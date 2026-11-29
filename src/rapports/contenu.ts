// Contenu d'un rapport de tableau, commun au PDF, au CSV et à Excel.
// Les libellés restent en français ; la traduction se fait à l'affichage.
import { bilanActuel, resumeBilan, statutVerification, type ResumeBilan } from '../bilan/bilan';
import { defautsDuPointResolus } from '../bilan/conformite';
import { blocsQualite, type BlocsQualite } from '../bilan/lignes-qualite';
import { pointsAtelier, type IdPoint } from '../controle/programme';
import { libelleStatut, type StatutDossier } from '../controle/progression';
import { dernierResultat, libelleResultat } from '../controle/resultats';
import { totauxDefauts, type Totaux } from '../defauts/comptage';
import {
  evenementsDuDefaut,
  fichesActuelles,
  libelleSuivi,
  libelleZone,
  photosDuDefaut,
  suiviDefaut,
  type EtapePhoto,
} from '../defauts/journal';
import { donneesBilan, nomDossier, realisateurs, type Dossier } from '../dossiers/modele';
import { dernierVisuel, libelleVisuel } from '../dossiers/visuel';

export interface LigneControle {
  point: IdPoint;
  titre: string;
  /** Libellé français du résultat, ou « À faire ». */
  resultat: string;
  justification: string;
  commentaire: string;
  le: string;
  corrections: number;
}

export interface LigneDefaut {
  numero: number;
  description: string;
  categorie: string;
  type: string;
  gravite: string;
  bloquant: boolean;
  suivi: string;
  erreurs: number;
  elements: number;
  zone: string;
  salarie: string;
  point: string;
  correction: string;
  constateLe: string;
  photos: { photo: string; etape: EtapePhoto }[];
}

export interface RapportTableau {
  genereLe: string;
  nom: string;
  projet: string;
  installation: string;
  schema: string;
  realisation: string;
  realisateurs: string;
  verificateur: string;
  creeLe: string;
  visuel: string;
  statut: StatutDossier;
  libelleStatut: string;
  controles: LigneControle[];
  defauts: LigneDefaut[];
  totaux: Totaux;
  /** Bilan enregistré, ou à défaut l'état actuel. */
  bilan: ResumeBilan;
  bilanTermine: boolean;
  /** Qualité à l'arrivée (note au premier contrôle) et remise en conformité. */
  qualite: BlocsQualite;
  /** Points « Non conformes » dont tous les défauts sont corrigés et validés. */
  pointsCorriges: IdPoint[];
}

function lignesControles(dossier: Dossier): LigneControle[] {
  return pointsAtelier.map(point => {
    const resultat = dernierResultat(dossier.resultats, point.id);
    return {
      point: point.id,
      titre: point.titre,
      resultat: resultat ? libelleResultat[resultat.resultat] : 'À faire',
      justification: resultat?.justification ?? '',
      commentaire: resultat?.commentaire ?? '',
      le: resultat?.le ?? '',
      corrections: dossier.resultats.filter(e => e.point === point.id && e.action === 'correction')
        .length,
    };
  });
}

function lignesDefauts(dossier: Dossier): LigneDefaut[] {
  return fichesActuelles(dossier.defauts).map((dernier, index) => {
    const fiche = dernier.fiche;
    const point = pointsAtelier.find(p => p.id === fiche.pointId);
    const constat = evenementsDuDefaut(dossier.defauts, dernier.defautId)[0]!;
    return {
      numero: index + 1,
      description: fiche.description,
      categorie: fiche.category,
      type: fiche.defectType,
      gravite: fiche.severity,
      bloquant: fiche.blocking,
      suivi: libelleSuivi[suiviDefaut(dossier.defauts, dernier.defautId)],
      erreurs: fiche.counting.countedErrors,
      elements: fiche.counting.affectedQuantity,
      zone: fiche.affectedZone ? libelleZone[fiche.affectedZone] : '',
      salarie: fiche.employeeId,
      point: point?.titre ?? '',
      correction: fiche.correction,
      constateLe: constat.le,
      photos: photosDuDefaut(dossier.defauts, dernier.defautId),
    };
  });
}

export function construireRapport(dossier: Dossier, genereLe: string): RapportTableau {
  const donnees = donneesBilan(dossier);
  const actuel = bilanActuel(donnees);
  const statut = statutVerification(donnees);
  const visuel = dernierVisuel(dossier.visuel);
  return {
    genereLe,
    nom: nomDossier(dossier),
    projet: dossier.projet,
    installation: dossier.installation,
    schema: dossier.schema,
    realisation: dossier.realisation === 'separe' ? 'Panneau et porte séparés' : 'Tableau complet',
    realisateurs: realisateurs(dossier),
    verificateur: dossier.verificateur,
    creeLe: dossier.creeLe,
    visuel: visuel ? libelleVisuel[visuel.valeur] : '',
    statut,
    libelleStatut: libelleStatut[statut],
    controles: lignesControles(dossier),
    defauts: lignesDefauts(dossier),
    totaux: totauxDefauts(fichesActuelles(dossier.defauts).map(f => f.fiche)),
    bilan: actuel?.resume ?? resumeBilan(donnees, dossier.verificateur, genereLe, ''),
    bilanTermine: Boolean(actuel),
    qualite: blocsQualite(dossier.defauts, dossier.bilans),
    pointsCorriges: pointsAtelier
      .map(point => point.id)
      .filter(id => defautsDuPointResolus(dossier.defauts, id)),
  };
}

/** Nom de fichier : « rapport_ES26-001A_2026-11-29 » sans caractère gênant. */
export function nomFichierRapport(rapport: RapportTableau, extension: string): string {
  const schema = rapport.schema.replace(/[^\w.-]+/g, '-').replace(/^-+|-+$/g, '') || 'tableau';
  return 'rapport_' + schema + '_' + rapport.genereLe.slice(0, 10) + extension;
}
