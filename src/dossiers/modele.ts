// Le dossier : un tableau électrique à contrôler, avec ses journaux.
// Règles de création reprises de cloud-prototype/server.ts
// (assistantDossierInput) et de cloud-prototype/assistant-dossier.sql.
import { PROGRAMME_ATELIER } from '../controle/programme';
import type { DonneesBilan, EvenementBilan } from '../bilan/bilan';
import type { EvenementResultat } from '../controle/resultats';
import type { EvenementDefaut } from '../defauts/journal';
import type { EvenementVisuel } from './visuel';

export const VERSION_DOSSIER = 1;

export interface Dossier {
  id: string;
  type: 'dossier';
  version: typeof VERSION_DOSSIER;
  programme: typeof PROGRAMME_ATELIER;
  projet: string;
  installation: string;
  schema: string;
  realisation: 'complet' | 'separe';
  /** Code du salarié : tout le tableau, ou le panneau en mode séparé. */
  realisePar: string;
  /** Code du salarié de la porte, en mode séparé seulement. */
  porte?: string;
  verificateur: string;
  creeLe: string;
  resultats: EvenementResultat[];
  visuel: EvenementVisuel[];
  defauts: EvenementDefaut[];
  bilans: EvenementBilan[];
}

export interface SaisieDossier {
  projet: string;
  installation: string;
  schema: string;
  realisation: 'complet' | 'separe';
  realisePar: string;
  porte: string;
  verificateur: string;
}

export type CodeErreurDossier =
  | 'champ-manquant'
  | 'texte-trop-long'
  | 'suffixe-revision'
  | 'salaries-identiques';

export class ErreurDossier extends Error {
  constructor(public readonly code: CodeErreurDossier) {
    super('Dossier refusé : ' + code);
  }
}

/**
 * Refuse un numéro de schéma qui se termine par une révision, par exemple
 * « CE26-079A rev B », « CE26-079A_rév.2 » ou « CE26-079A (révision C) ».
 * Expression reprise telle quelle de l'ancienne version.
 */
const SUFFIXE_REVISION = /(?:[\s._/()\-]r[ée]v(?:ision)?\.?[\s._/()\-]*[a-z0-9]+)\)?$/iu;

export function aUnSuffixeDeRevision(schema: string): boolean {
  return SUFFIXE_REVISION.test(schema.trim());
}

/** Clé de comparaison des numéros de schéma : sans espaces autour, en minuscules. */
export function cleSchema(schema: string): string {
  return schema.trim().toLowerCase();
}

/** Code salarié ou vérificateur : sans espaces autour, en majuscules. */
export function normaliserCode(code: string): string {
  return code.trim().toLocaleUpperCase('fr-FR');
}

function texte(valeur: string, maximum: number): string {
  const propre = valeur.trim();
  if (!propre) throw new ErreurDossier('champ-manquant');
  if (propre.length > maximum) throw new ErreurDossier('texte-trop-long');
  return propre;
}

const LONGUEUR_CODE = 40;

/** Vérifie et nettoie la saisie du formulaire de création. */
export function verifierSaisie(saisie: SaisieDossier): SaisieDossier {
  const separe = saisie.realisation === 'separe';
  const propre: SaisieDossier = {
    projet: texte(saisie.projet, 160),
    installation: texte(saisie.installation, 240),
    schema: texte(saisie.schema, 240),
    realisation: separe ? 'separe' : 'complet',
    realisePar: normaliserCode(texte(saisie.realisePar, LONGUEUR_CODE)),
    porte: separe ? normaliserCode(texte(saisie.porte, LONGUEUR_CODE)) : '',
    verificateur: normaliserCode(texte(saisie.verificateur, LONGUEUR_CODE)),
  };
  if (aUnSuffixeDeRevision(propre.schema)) throw new ErreurDossier('suffixe-revision');
  if (separe && propre.porte === propre.realisePar) {
    throw new ErreurDossier('salaries-identiques');
  }
  return propre;
}

/** Cherche un dossier existant qui porte déjà ce numéro de schéma. */
export function dossierDuSchema(
  dossiers: readonly Dossier[],
  schema: string,
): Dossier | undefined {
  const cle = cleSchema(schema);
  return dossiers.find(dossier => cleSchema(dossier.schema) === cle);
}

export function creerDossier(
  saisie: SaisieDossier,
  contexte: { id: string; le: string },
): Dossier {
  const propre = verifierSaisie(saisie);
  return {
    id: contexte.id,
    type: 'dossier',
    version: VERSION_DOSSIER,
    programme: PROGRAMME_ATELIER,
    projet: propre.projet,
    installation: propre.installation,
    schema: propre.schema,
    realisation: propre.realisation,
    realisePar: propre.realisePar,
    ...(propre.realisation === 'separe' ? { porte: propre.porte } : {}),
    verificateur: propre.verificateur,
    creeLe: contexte.le,
    resultats: [],
    visuel: [],
    defauts: [],
    bilans: [],
  };
}

/** Nom affiché : « Installation · Schéma ». */
export function nomDossier(dossier: Pick<Dossier, 'installation' | 'schema'>): string {
  return dossier.installation + ' · ' + dossier.schema;
}

/** Codes des réalisateurs : « TB-01 » ou « TB-01 · TB-02 » en mode séparé. */
export function realisateurs(dossier: Pick<Dossier, 'realisePar' | 'porte'>): string {
  return [dossier.realisePar, dossier.porte].filter(Boolean).join(' · ');
}

/** Données lues par le bilan de fin. */
export function donneesBilan(dossier: Dossier): DonneesBilan {
  return {
    reference: nomDossier(dossier),
    realisateurs: realisateurs(dossier),
    resultats: dossier.resultats,
    defauts: dossier.defauts,
    bilans: dossier.bilans,
  };
}

/**
 * Complète un dossier enregistré par une version précédente (étape 2) :
 * les journaux de défauts et de bilans y étaient absents.
 */
export function completerDossier(dossier: Dossier): Dossier {
  return {
    ...dossier,
    defauts: Array.isArray(dossier.defauts) ? dossier.defauts : [],
    bilans: Array.isArray(dossier.bilans) ? dossier.bilans : [],
  };
}

/** Vrai si l'enregistrement lu dans le stockage a bien la forme d'un dossier V2. */
export function estDossier(valeur: unknown): valeur is Dossier {
  if (valeur === null || typeof valeur !== 'object') return false;
  const d = valeur as Partial<Dossier>;
  return (
    d.type === 'dossier'
    && d.version === VERSION_DOSSIER
    && typeof d.id === 'string'
    && typeof d.schema === 'string'
    && typeof d.installation === 'string'
    && Array.isArray(d.resultats)
    && Array.isArray(d.visuel)
  );
}
