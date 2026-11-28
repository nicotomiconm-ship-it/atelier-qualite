// Résultats de contrôle : journal qu'on ne réécrit jamais.
// Règles reprises de lib/inspection/results.ts (appendResult) et de
// prototypes/browser-sync/domain.ts (motifs Matériel et Continuité).
import { ID_CONTINUITE, ID_MATERIEL, trouverPoint, type IdPoint } from './programme';

export const etatsResultat = [
  'conforming',
  'nonconforming',
  'unverified',
  'not-applicable',
] as const;
export type EtatResultat = (typeof etatsResultat)[number];

export const libelleResultat: Record<EtatResultat, string> = {
  conforming: 'Conforme',
  nonconforming: 'Non conforme',
  unverified: 'Non vérifié',
  'not-applicable': 'Non applicable',
};

export interface SaisieResultat {
  resultat: EtatResultat;
  justification?: string;
  commentaire?: string;
  motifCorrection?: string;
  /** Défaut lié : seulement avec « Non conforme ». */
  defaut?: string;
}

export interface EvenementResultat {
  id: string;
  point: IdPoint;
  resultat: EtatResultat;
  justification: string;
  commentaire: string;
  motifCorrection: string;
  action: 'initial' | 'correction';
  precedent?: string;
  defaut?: string;
  le: string;
  auteur: string;
}

export const LIMITE_JOURNAL = 5000;
const LONGUEUR_MAX_TEXTE = 4000;

export type CodeErreurResultat =
  | 'point-inconnu'
  | 'journal-plein'
  | 'texte-trop-long'
  | 'motif-correction'
  | 'justification-non-applicable'
  | 'motif-materiel'
  | 'motif-continuite'
  | 'identifiant-deja-utilise'
  | 'defaut-incompatible';

export class ErreurResultat extends Error {
  constructor(public readonly code: CodeErreurResultat) {
    super('Résultat refusé : ' + code);
  }
}

/** Dernier résultat d'un point, ou undefined si le point est « À faire ». */
export function dernierResultat(
  journal: readonly EvenementResultat[],
  point: IdPoint,
): EvenementResultat | undefined {
  return journal.findLast(evenement => evenement.point === point);
}

/** Vrai si ce choix exige un motif (Matériel ou Continuité « Non vérifié »). */
export function motifNonVerificationExige(point: IdPoint, resultat: EtatResultat): boolean {
  return resultat === 'unverified' && (point === ID_MATERIEL || point === ID_CONTINUITE);
}

function nettoyer(texte: string | undefined): string {
  const propre = (texte ?? '').trim();
  if (propre.length > LONGUEUR_MAX_TEXTE) throw new ErreurResultat('texte-trop-long');
  return propre;
}

/**
 * Ajoute un résultat au journal et rend le nouveau journal.
 * L'ancien journal n'est jamais modifié.
 */
export function ajouterResultat(
  journal: readonly EvenementResultat[],
  pointId: IdPoint,
  saisie: SaisieResultat,
  contexte: { id: string; le: string; auteur: string },
): EvenementResultat[] {
  const point = trouverPoint(pointId);
  if (!point) throw new ErreurResultat('point-inconnu');
  if (journal.length >= LIMITE_JOURNAL) throw new ErreurResultat('journal-plein');
  if (journal.some(evenement => evenement.id === contexte.id)) {
    throw new ErreurResultat('identifiant-deja-utilise');
  }
  const justification = nettoyer(saisie.justification);
  const commentaire = nettoyer(saisie.commentaire);
  const motifCorrection = nettoyer(saisie.motifCorrection);
  const precedent = dernierResultat(journal, pointId);

  if (precedent && !motifCorrection) throw new ErreurResultat('motif-correction');
  const nonApplicable = saisie.resultat === 'not-applicable';
  if (nonApplicable && point.justificationNonApplicableObligatoire && !justification) {
    throw new ErreurResultat('justification-non-applicable');
  }
  if (saisie.defaut && saisie.resultat !== 'nonconforming') {
    throw new ErreurResultat('defaut-incompatible');
  }
  if (motifNonVerificationExige(pointId, saisie.resultat) && !justification) {
    throw new ErreurResultat(pointId === ID_MATERIEL ? 'motif-materiel' : 'motif-continuite');
  }

  const evenement: EvenementResultat = {
    id: contexte.id,
    point: pointId,
    resultat: saisie.resultat,
    justification,
    commentaire,
    motifCorrection,
    action: precedent ? 'correction' : 'initial',
    ...(precedent ? { precedent: precedent.id } : {}),
    ...(saisie.defaut ? { defaut: saisie.defaut } : {}),
    le: contexte.le,
    auteur: contexte.auteur,
  };
  return [...journal, evenement];
}
