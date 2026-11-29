// Fichier Excel (.xlsx) : une archive zip de fichiers XML, fabriquée avec fflate.
import { strToU8, zipSync } from 'fflate';
import {
  COLONNES_PROFIL,
  lignesArrivee,
  lignesConformite,
  lignesProfil,
  MENTION_PROVISOIRE,
  TITRE_ARRIVEE,
  TITRE_CONFORMITE,
  type Ligne,
} from '../bilan/lignes-qualite';
import type { RapportTableau } from './contenu';
import { colonnesCsv } from './csv';

export const TYPE_EXCEL = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export type Cellule = string | number;

export interface Feuille {
  nom: string;
  largeurs: number[];
  lignes: Cellule[][];
  /** La première ligne est un en-tête (en gras). */
  entete: boolean;
}

/** Échappe un texte pour XML ; retire les caractères interdits ; limite Excel. */
export function texteXml(valeur: string): string {
  const permis = Array.from(valeur).filter(caractere => {
    const code = caractere.codePointAt(0)!;
    return code === 9 || code === 10 || code === 13
      || (code >= 32 && code !== 0xfffe && code !== 0xffff);
  });
  return permis
    .join('')
    .slice(0, 32767)
    .replace(/_(?=x[0-9a-f]{4}_)/gi, '_x005F_')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** « A », « B », … « Z », « AA »… */
export function nomColonne(index: number): string {
  let nom = '';
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) {
    nom = String.fromCharCode(65 + ((n - 1) % 26)) + nom;
  }
  return nom;
}

function celluleXml(valeur: Cellule, reference: string, style: number): string {
  const attributStyle = style ? ' s="' + style + '"' : '';
  if (typeof valeur === 'number' && Number.isFinite(valeur)) {
    return '<c r="' + reference + '"' + attributStyle + '><v>' + valeur + '</v></c>';
  }
  return '<c r="' + reference + '" t="inlineStr"' + attributStyle
    + '><is><t xml:space="preserve">' + texteXml(String(valeur)) + '</t></is></c>';
}

function feuilleXml(feuille: Feuille): string {
  const colonnes = feuille.largeurs
    .map((l, i) => '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + l
      + '" customWidth="1"/>')
    .join('');
  const lignes = feuille.lignes
    .map((valeurs, i) => {
      const style = feuille.entete && i === 0 ? 1 : 0;
      const cellules = valeurs.map((v, j) => celluleXml(v, nomColonne(j) + (i + 1), style));
      return '<row r="' + (i + 1) + '">' + cellules.join('') + '</row>';
    })
    .join('');
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
    + '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
    + (colonnes ? '<cols>' + colonnes + '</cols>' : '')
    + '<sheetData>' + lignes + '</sheetData></worksheet>';
}

/** Nom d'onglet accepté par Excel : 31 caractères, sans : \ / ? * [ ]. */
export function nomOnglet(nom: string): string {
  return nom.replace(/[:\\/?*[\]]/g, ' ').slice(0, 31).trim() || 'Feuille';
}

const NS_PACKAGE = 'http://schemas.openxmlformats.org/package/2006';
const NS_RELATIONS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const ENTETE_XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';

function typesDeContenu(nombre: number): string {
  const feuilles = Array.from({ length: nombre }, (_, i) =>
    '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="'
    + 'application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('');
  return ENTETE_XML + '<Types xmlns="' + NS_PACKAGE + '/content-types">'
    + '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.'
    + 'relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'
    + '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-'
    + 'officedocument.spreadsheetml.sheet.main+xml"/>'
    + '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-'
    + 'officedocument.spreadsheetml.styles+xml"/>' + feuilles + '</Types>';
}

function classeurXml(feuilles: readonly Feuille[]): string {
  const onglets = feuilles.map((f, i) =>
    '<sheet name="' + texteXml(nomOnglet(f.nom)) + '" sheetId="' + (i + 1)
    + '" r:id="rId' + (i + 1) + '"/>').join('');
  return ENTETE_XML
    + '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" '
    + 'xmlns:r="' + NS_RELATIONS + '"><sheets>' + onglets + '</sheets></workbook>';
}

function relationsClasseur(nombre: number): string {
  const type = NS_RELATIONS + '/';
  const feuilles = Array.from({ length: nombre }, (_, i) =>
    '<Relationship Id="rId' + (i + 1) + '" Type="' + type + 'worksheet" '
    + 'Target="worksheets/sheet' + (i + 1) + '.xml"/>').join('');
  return ENTETE_XML + '<Relationships xmlns="' + NS_PACKAGE + '/relationships">' + feuilles
    + '<Relationship Id="rId' + (nombre + 1) + '" Type="' + type + 'styles" '
    + 'Target="styles.xml"/></Relationships>';
}

const STYLES = ENTETE_XML
  + '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
  + '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font>'
  + '<font><b/><sz val="11"/><name val="Calibri"/></font></fonts>'
  + '<fills count="2"><fill><patternFill patternType="none"/></fill>'
  + '<fill><patternFill patternType="gray125"/></fill></fills>'
  + '<borders count="1"><border/></borders>'
  + '<cellStyleXfs count="1"><xf/></cellStyleXfs>'
  + '<cellXfs count="2"><xf fontId="0"/><xf fontId="1" applyFont="1"/></cellXfs>'
  + '</styleSheet>';

const RELATIONS_RACINE = ENTETE_XML + '<Relationships xmlns="' + NS_PACKAGE
  + '/relationships"><Relationship Id="rId1" Type="' + NS_RELATIONS
  + '/officeDocument" Target="xl/workbook.xml"/></Relationships>';

/** Fabrique le classeur Excel complet. */
export function creerClasseur(feuilles: readonly Feuille[]): Uint8Array<ArrayBuffer> {
  const fichiers: Record<string, Uint8Array> = {
    '[Content_Types].xml': strToU8(typesDeContenu(feuilles.length)),
    '_rels/.rels': strToU8(RELATIONS_RACINE),
    'xl/workbook.xml': strToU8(classeurXml(feuilles)),
    'xl/_rels/workbook.xml.rels': strToU8(relationsClasseur(feuilles.length)),
    'xl/styles.xml': strToU8(STYLES),
  };
  feuilles.forEach((feuille, i) => {
    fichiers['xl/worksheets/sheet' + (i + 1) + '.xml'] = strToU8(feuilleXml(feuille));
  });
  // Copie dans un tampon ordinaire, attendu par le téléchargement.
  return new Uint8Array(zipSync(fichiers, { level: 6 }));
}

type Traduire = (texte: string, valeurs?: Record<string, string | number>) => string;
type FormaterDate = (iso: string) => string;

function traduireLignes(lignes: readonly Ligne[], t: Traduire): Cellule[][] {
  return lignes.map(([libelle, valeur]) => [t(libelle), valeur]);
}

function feuilleSynthese(r: RapportTableau, t: Traduire, date: FormaterDate): Feuille {
  const b = r.bilan;
  const premier = r.qualite.premier;
  const lignes: Cellule[][] = [
    [t('Tableau'), r.nom],
    [t('Projet'), r.projet],
    [t('Réalisation du tableau'), t(r.realisation)],
    [t('Réalisé par'), r.realisateurs],
    [t('Vérificateur'), r.verificateur],
    [t('Statut'), t(r.libelleStatut)],
    [t('Vérification visuelle'), r.visuel ? t(r.visuel) : ''],
    [t(TITRE_ARRIVEE), premier.etat === 'provisoire' ? t(MENTION_PROVISOIRE) : ''],
    COLONNES_PROFIL.map(colonne => t(colonne)),
    ...lignesProfil(premier).map(([gravite, defauts, erreurs]) => [t(gravite), defauts, erreurs]),
    ...traduireLignes(lignesArrivee(premier), t),
    [t(TITRE_CONFORMITE), ''],
    ...traduireLignes(lignesConformite(r.qualite.conformite, t), t),
    [t('Réserves'), b.reservations],
    [t('Observation finale'), b.observation ?? ''],
    [t('Date de fin'), r.bilanTermine ? date(b.endedAt) : ''],
    [t('Rapport généré le'), date(r.genereLe)],
  ];
  return { nom: t('Synthèse'), largeurs: [34, 60, 18], lignes, entete: false };
}

function feuilleControles(r: RapportTableau, t: Traduire, date: FormaterDate): Feuille {
  const entete = ['Contrôle', 'Résultat', 'Justification', 'Commentaire', 'Corrections', 'Date']
    .map(texte => t(texte));
  const lignes: Cellule[][] = r.controles.map(c => [
    t(c.titre), t(c.resultat), c.justification, c.commentaire, c.corrections,
    c.le ? date(c.le) : '',
  ]);
  return { nom: t('Contrôles'), largeurs: [32, 16, 40, 40, 12, 20], lignes: [entete, ...lignes],
    entete: true };
}

/** Feuille des défauts, pour un ou plusieurs tableaux. */
export function feuilleDefauts(
  rapports: readonly RapportTableau[],
  t: Traduire,
  date: FormaterDate,
): Feuille {
  const lignes: Cellule[][] = rapports.flatMap(r => r.defauts.map(d => [
    r.projet, r.installation, r.schema, r.realisateurs, r.verificateur, t(r.libelleStatut),
    d.numero, d.description, d.point ? t(d.point) : '', t(d.categorie), t(d.type),
    t(d.gravite), d.bloquant ? t('oui') : t('non'), t(d.suivi), d.erreurs, d.elements,
    d.zone ? t(d.zone) : '', d.salarie, d.correction, date(d.constateLe),
  ]));
  const largeurs = [16, 22, 14, 14, 12, 18, 5, 40, 26, 14, 26, 10, 9, 18, 9, 9, 18, 10, 36, 18];
  const entete = colonnesCsv.map(texte => t(texte));
  return { nom: t('Défauts'), largeurs, lignes: [entete, ...lignes], entete: true };
}

export function classeurRapport(r: RapportTableau, t: Traduire, date: FormaterDate) {
  return creerClasseur([
    feuilleSynthese(r, t, date),
    feuilleControles(r, t, date),
    feuilleDefauts([r], t, date),
  ]);
}
