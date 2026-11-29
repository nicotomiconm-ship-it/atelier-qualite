// Journal des défauts d'un tableau : constat, correction, validation simple,
// rectification du comptage. Porté de prototypes/browser-sync/defects.ts
// (appendDefect) pour un seul utilisateur, sans la partie responsable.
// Chaque événement recopie l'état complet de la fiche ; l'état actuel est le
// dernier événement. Rien n'est jamais réécrit.
import { trouverPoint, type IdPoint } from '../controle/programme';
import { causes, niveauxGravite, type Cause, type Gravite } from '../notation/notation';
import type { ZoneTravail } from '../notation/notation';
import { categories, typesDefaut, type Categorie, type TypeDefaut } from './catalogue';
import { preparerComptage, type Comptage } from './comptage';

export type EtatDefaut = 'Ouvert' | 'À revérifier' | 'Clôturé';

export const zonesConcernees = ['panel', 'door', 'common', 'unknown'] as const;
export type ZoneConcernee = (typeof zonesConcernees)[number];

export const libelleZone: Record<ZoneConcernee, string> = {
  panel: 'Panneau',
  door: 'Porte',
  common: 'Panneau et porte / Commun',
  unknown: 'Origine indéterminée',
};

/** Fiche de défaut. Les noms de champs suivent l'ancienne version (notation). */
export interface FicheDefaut {
  description: string;
  category: Categorie;
  defectType: TypeDefaut;
  severity: Gravite;
  blocking: boolean;
  counting: Comptage;
  initialCounting: Comptage;
  cause: Cause;
  employeeId: string;
  workArea: '' | ZoneTravail;
  attributionConfirmed: false;
  attributionStatus: 'pending';
  affectedZone?: ZoneConcernee;
  pointId?: IdPoint;
  state: EtatDefaut;
  correction: string;
  verification: string;
  photo?: string;
  validationMode?: 'simple-correction';
  independentControl?: 'not-established';
}

export type TypeEvenementDefaut = 'constat' | 'correction' | 'validation' | 'comptage';

export interface EvenementDefaut {
  id: string;
  defautId: string;
  type: TypeEvenementDefaut;
  le: string;
  auteur: string;
  fiche: FicheDefaut;
  motif: string;
  photo?: string;
  correctionId?: string;
  resultat?: 'accepted' | 'rejected';
}

export type CodeErreurDefaut =
  | 'description-manquante'
  | 'gravite-manquante'
  | 'categorie-invalide'
  | 'type-invalide'
  | 'zone-manquante'
  | 'zone-interdite'
  | 'point-inconnu'
  | 'defaut-existant'
  | 'defaut-inconnu'
  | 'correction-perimee'
  | 'motif-comptage'
  | 'texte-trop-long'
  | 'journal-plein';

export class ErreurDefaut extends Error {
  constructor(public readonly code: CodeErreurDefaut) {
    super('Défaut refusé : ' + code);
  }
}

export const LIMITE_JOURNAL_DEFAUTS = 5000;

export const MENTION_VALIDATION_SIMPLE =
  'Validation simple de correction / Validare simplă a corecției. '
  + 'Contrôle indépendant non établi / Control independent neconfirmat. '
  + 'Aucune autorisation électrique finale / Fără autorizare electrică finală.';

/** Ce que l'appareil sait du tableau pour proposer l'attribution. */
export interface InfoTableau {
  realisation: 'complet' | 'separe';
  realisePar: string;
  porte?: string;
}

export interface Contexte {
  id: string;
  le: string;
  auteur: string;
}

function texteObligatoire(valeur: string | undefined, code: CodeErreurDefaut): string {
  const propre = (valeur ?? '').trim();
  if (!propre) throw new ErreurDefaut(code);
  if (propre.length > 4000) throw new ErreurDefaut('texte-trop-long');
  return propre;
}

// ---- Lecture du journal ----

/** Dernier événement de chaque défaut, dans l'ordre de création. */
export function fichesActuelles(journal: readonly EvenementDefaut[]): EvenementDefaut[] {
  const derniers = new Map<string, EvenementDefaut>();
  for (const evenement of journal) derniers.set(evenement.defautId, evenement);
  return [...derniers.values()];
}

export function evenementsDuDefaut(journal: readonly EvenementDefaut[], defautId: string) {
  return journal.filter(e => e.defautId === defautId);
}

/** Correction en cours : la dernière déclarée. */
export function correctionActive(journal: readonly EvenementDefaut[], defautId: string) {
  return evenementsDuDefaut(journal, defautId).findLast(e => e.type === 'correction');
}

/**
 * Un défaut est résolu s'il est Clôturé et qu'une validation acceptée vise
 * sa correction actuelle.
 */
export function estResolu(journal: readonly EvenementDefaut[], defautId: string): boolean {
  const evenements = evenementsDuDefaut(journal, defautId);
  const dernier = evenements.at(-1);
  const correction = correctionActive(journal, defautId);
  const validation = evenements.findLast(
    e => e.type === 'validation' && e.resultat === 'accepted' && e.correctionId === correction?.id,
  );
  return Boolean(dernier?.fiche.state === 'Clôturé' && correction && validation);
}

export type SuiviDefaut = 'a-corriger' | 'a-valider' | 'resolu';

export const libelleSuivi: Record<SuiviDefaut, string> = {
  'a-corriger': 'À corriger',
  'a-valider': 'Correction à valider',
  resolu: 'Résolu',
};

/** Où en est un défaut, pour l'affichage et les rapports. */
export function suiviDefaut(journal: readonly EvenementDefaut[], defautId: string): SuiviDefaut {
  if (estResolu(journal, defautId)) return 'resolu';
  const dernier = evenementsDuDefaut(journal, defautId).at(-1);
  return dernier?.fiche.state === 'À revérifier' ? 'a-valider' : 'a-corriger';
}

export type EtapePhoto = 'initial' | 'correction' | 'verification';

/** Photos d'un défaut, avec l'étape où elles ont été prises, sans doublon. */
export function photosDuDefaut(journal: readonly EvenementDefaut[], defautId: string) {
  const etapes: Record<TypeEvenementDefaut, EtapePhoto> = {
    constat: 'initial',
    correction: 'correction',
    validation: 'verification',
    comptage: 'initial',
  };
  const photos: { photo: string; etape: EtapePhoto }[] = [];
  for (const evenement of evenementsDuDefaut(journal, defautId)) {
    if (evenement.photo && !photos.some(p => p.photo === evenement.photo)) {
      photos.push({ photo: evenement.photo, etape: etapes[evenement.type] });
    }
  }
  return photos;
}

// ---- Écriture ----

function ajouter(journal: readonly EvenementDefaut[], evenement: EvenementDefaut) {
  if (journal.length >= LIMITE_JOURNAL_DEFAUTS) throw new ErreurDefaut('journal-plein');
  if (journal.some(e => e.id === evenement.id)) throw new ErreurDefaut('defaut-existant');
  return [...journal, evenement];
}

function ficheActuelle(journal: readonly EvenementDefaut[], defautId: string): FicheDefaut {
  const dernier = evenementsDuDefaut(journal, defautId).at(-1);
  if (!dernier) throw new ErreurDefaut('defaut-inconnu');
  return { ...dernier.fiche };
}

export interface SaisieConstat {
  description: string;
  severity?: string;
  category?: string;
  defectType?: string;
  blocking?: boolean;
  affectedZone?: ZoneConcernee;
  pointId?: IdPoint;
  photo?: string;
}

/** Catégorie et type proposés selon le point d'origine (comme l'ancienne version). */
export function typeParDefaut(pointId?: IdPoint): { category: Categorie; defectType: TypeDefaut } {
  if (pointId === 'atelier-apparatus') {
    return { category: 'Composants', defectType: 'Discordance entre schéma et tableau' };
  }
  if (pointId === 'atelier-sections') {
    return { category: 'Câblage', defectType: 'Section incorrecte' };
  }
  return { category: 'Câblage', defectType: 'Autre défaut' };
}

/**
 * Attribution proposée, jamais confirmée ici (décision P4).
 * Tableau complet : le réalisateur, origine à déterminer.
 * Panneau et porte séparés : le salarié de la zone choisie.
 */
export function attributionProposee(
  tableau: InfoTableau,
  zone?: ZoneConcernee,
): { cause: Cause; employeeId: string; workArea: '' | ZoneTravail } {
  if (tableau.realisation === 'complet') {
    return { cause: 'À déterminer', employeeId: tableau.realisePar, workArea: '' };
  }
  if (zone === 'panel') {
    return { cause: 'Réalisation', employeeId: tableau.realisePar, workArea: 'panel' };
  }
  if (zone === 'door' && tableau.porte) {
    return { cause: 'Réalisation', employeeId: tableau.porte, workArea: 'door' };
  }
  return { cause: 'À déterminer', employeeId: '', workArea: '' };
}

function verifierZone(tableau: InfoTableau, zone?: ZoneConcernee): void {
  if (tableau.realisation === 'separe') {
    if (!zone || !zonesConcernees.includes(zone)) throw new ErreurDefaut('zone-manquante');
  } else if (zone) {
    throw new ErreurDefaut('zone-interdite');
  }
}

export function constaterDefaut(
  journal: readonly EvenementDefaut[],
  defautId: string,
  saisie: SaisieConstat,
  tableau: InfoTableau,
  contexte: Contexte,
): EvenementDefaut[] {
  if (journal.some(e => e.defautId === defautId)) throw new ErreurDefaut('defaut-existant');
  const description = texteObligatoire(saisie.description, 'description-manquante');
  if (!(niveauxGravite as readonly unknown[]).includes(saisie.severity)) {
    throw new ErreurDefaut('gravite-manquante');
  }
  if (saisie.pointId && !trouverPoint(saisie.pointId)) throw new ErreurDefaut('point-inconnu');
  const propose = typeParDefaut(saisie.pointId);
  const category = saisie.category ?? propose.category;
  const defectType = saisie.defectType ?? propose.defectType;
  if (!(categories as readonly string[]).includes(category)) {
    throw new ErreurDefaut('categorie-invalide');
  }
  if (!(typesDefaut as readonly string[]).includes(defectType)) {
    throw new ErreurDefaut('type-invalide');
  }
  verifierZone(tableau, saisie.affectedZone);
  const severity = saisie.severity as Gravite;
  const comptage = preparerComptage(undefined);
  const fiche: FicheDefaut = {
    description,
    category: category as Categorie,
    defectType: defectType as TypeDefaut,
    severity,
    // Un défaut Critique est toujours bloquant.
    blocking: severity === 'Critique' || saisie.blocking === true,
    counting: comptage.counting,
    initialCounting: comptage.initialCounting,
    ...attributionProposee(tableau, saisie.affectedZone),
    attributionConfirmed: false,
    attributionStatus: 'pending',
    ...(saisie.affectedZone ? { affectedZone: saisie.affectedZone } : {}),
    ...(saisie.pointId ? { pointId: saisie.pointId } : {}),
    state: 'Ouvert',
    correction: '',
    verification: '',
    ...(saisie.photo ? { photo: saisie.photo } : {}),
  };
  if (!causes.includes(fiche.cause)) throw new ErreurDefaut('defaut-inconnu');
  return ajouter(journal, {
    ...contexte,
    defautId,
    type: 'constat',
    fiche,
    motif: '',
    ...(saisie.photo ? { photo: saisie.photo } : {}),
  });
}

export function declarerCorrection(
  journal: readonly EvenementDefaut[],
  defautId: string,
  saisie: { description: string; photo?: string },
  contexte: Contexte,
): EvenementDefaut[] {
  const fiche = ficheActuelle(journal, defautId);
  const description = texteObligatoire(saisie.description, 'description-manquante');
  const suivante: FicheDefaut = {
    ...fiche,
    correction: description,
    verification: '',
    state: 'À revérifier',
    ...(saisie.photo ? { photo: saisie.photo } : {}),
  };
  delete suivante.validationMode;
  delete suivante.independentControl;
  return ajouter(journal, {
    ...contexte,
    defautId,
    type: 'correction',
    fiche: suivante,
    motif: description,
    ...(saisie.photo ? { photo: saisie.photo } : {}),
  });
}

/**
 * Validation simple de la correction (l'auteur de la correction peut valider) :
 * acceptée → Clôturé ; refusée → reste À revérifier. Ce n'est ni une
 * contre-vérification indépendante ni une autorisation de mise sous tension.
 */
export function validerCorrection(
  journal: readonly EvenementDefaut[],
  defautId: string,
  saisie: {
    correctionId: string;
    resultat: 'accepted' | 'rejected';
    description: string;
    photo?: string;
  },
  contexte: Contexte,
): EvenementDefaut[] {
  const fiche = ficheActuelle(journal, defautId);
  const correction = correctionActive(journal, defautId);
  if (!correction || correction.id !== saisie.correctionId) {
    throw new ErreurDefaut('correction-perimee');
  }
  const description = texteObligatoire(saisie.description, 'description-manquante');
  const suivante: FicheDefaut = {
    ...fiche,
    verification: description + ' — ' + MENTION_VALIDATION_SIMPLE,
    state: saisie.resultat === 'accepted' ? 'Clôturé' : 'À revérifier',
    validationMode: 'simple-correction',
    independentControl: 'not-established',
    ...(saisie.photo ? { photo: saisie.photo } : {}),
  };
  return ajouter(journal, {
    ...contexte,
    defautId,
    type: 'validation',
    fiche: suivante,
    motif: description,
    correctionId: saisie.correctionId,
    resultat: saisie.resultat,
    ...(saisie.photo ? { photo: saisie.photo } : {}),
  });
}

/** Rectifie le comptage ; justification toujours obligatoire. Pas de photo. */
export function rectifierComptage(
  journal: readonly EvenementDefaut[],
  defautId: string,
  saisie: { counting: Omit<Comptage, 'reason'>; motif: string },
  contexte: Contexte,
): EvenementDefaut[] {
  const fiche = ficheActuelle(journal, defautId);
  const motif = texteObligatoire(saisie.motif, 'motif-comptage');
  const comptage = preparerComptage({ ...saisie.counting, reason: motif }, fiche);
  return ajouter(journal, {
    ...contexte,
    defautId,
    type: 'comptage',
    fiche: { ...fiche, counting: comptage.counting },
    motif,
  });
}
