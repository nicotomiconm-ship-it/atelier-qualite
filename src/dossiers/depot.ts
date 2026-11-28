// Lecture et écriture des dossiers dans le stockage.
import { reprendreVerification, terminerVerification } from '../bilan/bilan';
import { ajouterResultat, dernierResultat, type SaisieResultat } from '../controle/resultats';
import type { IdPoint } from '../controle/programme';
import type { Comptage } from '../defauts/comptage';
import {
  constaterDefaut,
  declarerCorrection,
  rectifierComptage,
  validerCorrection,
  type SaisieConstat,
} from '../defauts/journal';
import type { PhotoPreparee } from '../photos/compression';
import type { Stockage } from '../stockage/types';
import {
  completerDossier,
  creerDossier,
  donneesBilan,
  dossierDuSchema,
  estDossier,
  verifierSaisie,
  type Dossier,
  type SaisieDossier,
} from './modele';
import { ajouterVisuel, type ValeurVisuel } from './visuel';

let dernierInstant = 0;

/**
 * Date ISO toujours croissante : deux actions faites dans la même
 * milliseconde restent dans le bon ordre.
 */
export function maintenant(): string {
  dernierInstant = Math.max(Date.now(), dernierInstant + 1);
  return new Date(dernierInstant).toISOString();
}

/** Les dossiers valides, du plus récent au plus ancien. */
export async function listerDossiers(stockage: Stockage): Promise<Dossier[]> {
  const dossiers: Dossier[] = [];
  for (const enregistrement of await stockage.lireTout('dossiers')) {
    if (estDossier(enregistrement)) dossiers.push(completerDossier(enregistrement));
  }
  return dossiers.sort((a, b) => (a.creeLe < b.creeLe ? 1 : a.creeLe > b.creeLe ? -1 : 0));
}

export async function lireDossier(stockage: Stockage, id: string): Promise<Dossier | undefined> {
  const enregistrement = await stockage.lire('dossiers', id);
  return estDossier(enregistrement) ? completerDossier(enregistrement) : undefined;
}

export type ResultatCreation =
  | { etat: 'cree'; dossier: Dossier }
  | { etat: 'existant'; dossier: Dossier };

/** Crée un dossier, sauf si son numéro de schéma existe déjà sur l'appareil. */
export async function creerNouveauDossier(
  stockage: Stockage,
  saisie: SaisieDossier,
  contexte: { id: string; le: string },
): Promise<ResultatCreation> {
  const propre = verifierSaisie(saisie);
  const existant = dossierDuSchema(await listerDossiers(stockage), propre.schema);
  if (existant) return { etat: 'existant', dossier: existant };
  const dossier = creerDossier(propre, contexte);
  await stockage.ecrire('dossiers', { ...dossier });
  return { etat: 'cree', dossier };
}

async function modifier(
  stockage: Stockage,
  id: string,
  changer: (dossier: Dossier) => Dossier,
): Promise<Dossier> {
  const actuel = await lireDossier(stockage, id);
  if (!actuel) throw new Error('Dossier introuvable.');
  const suivant = changer(actuel);
  await stockage.ecrire('dossiers', { ...suivant });
  return suivant;
}

/** Enregistre la photo, puis le dossier ; retire la photo si le dossier échoue. */
async function modifierAvecPhoto(
  stockage: Stockage,
  id: string,
  photo: PhotoPreparee | undefined,
  changer: (dossier: Dossier, photoId?: string) => Dossier,
): Promise<Dossier> {
  if (!photo) return modifier(stockage, id, dossier => changer(dossier));
  const photoId = crypto.randomUUID();
  await stockage.ecrirePhoto({ id: photoId, type: photo.type, octets: photo.octets });
  try {
    return await modifier(stockage, id, dossier => changer(dossier, photoId));
  } catch (erreur) {
    await stockage.supprimerPhoto(photoId).catch(() => undefined);
    throw erreur;
  }
}

function contexte(dossier: Dossier) {
  return { id: crypto.randomUUID(), le: maintenant(), auteur: dossier.verificateur };
}

export function enregistrerResultat(
  stockage: Stockage,
  id: string,
  point: IdPoint,
  saisie: SaisieResultat,
): Promise<Dossier> {
  return modifier(stockage, id, dossier => ({
    ...dossier,
    resultats: ajouterResultat(dossier.resultats, point, saisie, contexte(dossier)),
  }));
}

export function enregistrerVisuel(
  stockage: Stockage,
  id: string,
  valeur: ValeurVisuel,
): Promise<Dossier> {
  return modifier(stockage, id, dossier => ({
    ...dossier,
    visuel: ajouterVisuel(dossier.visuel, valeur, contexte(dossier)),
  }));
}

/**
 * Constate un défaut. S'il vient d'un point de contrôle, ce point passe à
 * « Non conforme » avec le défaut lié (comme l'ancienne version).
 */
export function enregistrerConstat(
  stockage: Stockage,
  id: string,
  saisie: Omit<SaisieConstat, 'photo'>,
  photo?: PhotoPreparee,
): Promise<Dossier> {
  return modifierAvecPhoto(stockage, id, photo, (dossier, photoId) => {
    const defautId = crypto.randomUUID();
    const defauts = constaterDefaut(
      dossier.defauts,
      defautId,
      { ...saisie, ...(photoId ? { photo: photoId } : {}) },
      dossier,
      contexte(dossier),
    );
    let resultats = dossier.resultats;
    if (saisie.pointId) {
      const precedent = dernierResultat(resultats, saisie.pointId);
      if (precedent?.resultat !== 'nonconforming') {
        resultats = ajouterResultat(resultats, saisie.pointId, {
          resultat: 'nonconforming',
          defaut: defautId,
          motifCorrection: precedent ? 'Constat de défaut associé.' : '',
        }, contexte(dossier));
      }
    }
    return { ...dossier, defauts, resultats };
  });
}

export function enregistrerCorrection(
  stockage: Stockage,
  id: string,
  defautId: string,
  description: string,
  photo?: PhotoPreparee,
): Promise<Dossier> {
  return modifierAvecPhoto(stockage, id, photo, (dossier, photoId) => ({
    ...dossier,
    defauts: declarerCorrection(dossier.defauts, defautId, {
      description,
      ...(photoId ? { photo: photoId } : {}),
    }, contexte(dossier)),
  }));
}

export const TEXTE_VALIDATION =
  'Correction contrôlée et jugée satisfaisante — validation simple.';

/** « Valider conforme » : validation simple acceptée de la correction actuelle. */
export function enregistrerValidation(
  stockage: Stockage,
  id: string,
  defautId: string,
  correctionId: string,
): Promise<Dossier> {
  return modifier(stockage, id, dossier => ({
    ...dossier,
    defauts: validerCorrection(dossier.defauts, defautId, {
      correctionId,
      resultat: 'accepted',
      description: TEXTE_VALIDATION,
    }, contexte(dossier)),
  }));
}

export function enregistrerComptage(
  stockage: Stockage,
  id: string,
  defautId: string,
  counting: Omit<Comptage, 'reason'>,
  motif: string,
): Promise<Dossier> {
  return modifier(stockage, id, dossier => ({
    ...dossier,
    defauts: rectifierComptage(dossier.defauts, defautId, { counting, motif }, contexte(dossier)),
  }));
}

export function enregistrerFin(
  stockage: Stockage,
  id: string,
  saisie: { reserves: string; observation: string },
): Promise<Dossier> {
  return modifier(stockage, id, dossier => ({
    ...dossier,
    bilans: terminerVerification(donneesBilan(dossier), saisie, contexte(dossier)),
  }));
}

export function enregistrerReprise(stockage: Stockage, id: string, motif: string) {
  return modifier(stockage, id, dossier => ({
    ...dossier,
    bilans: reprendreVerification(donneesBilan(dossier), motif, contexte(dossier)),
  }));
}

/** Codes salariés déjà utilisés sur l'appareil, pour les proposer à la saisie. */
export function codesConnus(dossiers: readonly Dossier[]): string[] {
  const codes = dossiers.flatMap(d => [d.realisePar, ...(d.porte ? [d.porte] : [])]);
  return [...new Set(codes)].sort();
}

export function projetsConnus(dossiers: readonly Dossier[]): string[] {
  return [...new Set(dossiers.map(d => d.projet))].sort();
}
