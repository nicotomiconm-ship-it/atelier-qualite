// Rappel de sauvegarde (choix validé : 7 jours).
import type { Dossier } from '../dossiers/modele';

export const JOURS_RAPPEL = 7;
const UN_JOUR = 24 * 60 * 60 * 1000;

export type MotifRappel = 'jamais' | 'bilan' | 'ancienne';

export const messageRappel: Record<MotifRappel, string> = {
  jamais: 'Aucune sauvegarde n’a encore été faite sur cet appareil.',
  bilan: 'Une vérification a été terminée depuis la dernière sauvegarde.',
  ancienne: 'Dernière sauvegarde il y a plus de 7 jours.',
};

/** Vrai si le tableau contient du travail qui mérite d'être sauvegardé. */
function aDuTravail(dossier: Dossier): boolean {
  return dossier.resultats.length > 0 || dossier.defauts.length > 0 || dossier.visuel.length > 0;
}

/**
 * Raison d'afficher le rappel, ou undefined. Aucun rappel tant qu'aucun
 * tableau ne contient de travail.
 */
export function motifRappel(
  dossiers: readonly Dossier[],
  derniereSauvegarde: string | undefined,
  maintenant: number,
): MotifRappel | undefined {
  if (!dossiers.some(aDuTravail)) return undefined;
  if (!derniereSauvegarde) return 'jamais';
  const derniere = Date.parse(derniereSauvegarde);
  const bilanApres = dossiers.some(d =>
    d.bilans.some(b => b.type === 'fin' && Date.parse(b.le) > derniere));
  if (bilanApres) return 'bilan';
  if (maintenant - derniere > JOURS_RAPPEL * UN_JOUR) return 'ancienne';
  return undefined;
}
