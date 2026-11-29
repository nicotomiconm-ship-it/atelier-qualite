// Remise en conformité d'un tableau (plan, étape 4.2) : où en sont les défauts
// aujourd'hui, et en combien de temps ils ont été corrigés. N'entre pas dans la note.
import type { IdPoint } from '../controle/programme';
import {
  correctionActive,
  estResolu,
  evenementsDuDefaut,
  fichesActuelles,
  type EvenementDefaut,
} from '../defauts/journal';

const UNE_HEURE = 3_600_000;
const UN_JOUR = 24 * UNE_HEURE;

export interface RemiseEnConformite {
  resolus: number;
  ouverts: number;
  bloquantsOuverts: number;
  /** Délai moyen de correction en millisecondes ; absent si aucun défaut résolu. */
  delaiMoyen?: number;
}

/**
 * Délai de correction d'un défaut résolu : du constat jusqu'à la validation
 * acceptée de sa correction actuelle (celle qui l'a résolu). Si une première
 * correction a été refusée, on compte jusqu'à la validation acceptée finale.
 */
export function delaiCorrection(
  journal: readonly EvenementDefaut[],
  defautId: string,
): number | undefined {
  if (!estResolu(journal, defautId)) return undefined;
  const evenements = evenementsDuDefaut(journal, defautId);
  const constat = evenements.find(e => e.type === 'constat');
  const correction = correctionActive(journal, defautId);
  const validation = evenements.findLast(e =>
    e.type === 'validation' && e.resultat === 'accepted' && e.correctionId === correction?.id);
  if (!constat || !validation) return undefined;
  return Math.max(0, Date.parse(validation.le) - Date.parse(constat.le));
}

export function remiseEnConformite(journal: readonly EvenementDefaut[]): RemiseEnConformite {
  const fiches = fichesActuelles(journal);
  const resolus = fiches.filter(f => estResolu(journal, f.defautId));
  const ouverts = fiches.filter(f => !resolus.includes(f));
  const delais = resolus
    .map(f => delaiCorrection(journal, f.defautId))
    .filter((delai): delai is number => delai !== undefined);
  const total = delais.reduce((somme, delai) => somme + delai, 0);
  return {
    resolus: resolus.length,
    ouverts: ouverts.length,
    bloquantsOuverts: ouverts.filter(f => f.fiche.blocking).length,
    ...(delais.length ? { delaiMoyen: total / delais.length } : {}),
  };
}

export type UniteDelai = 'moins-une-heure' | 'heures' | 'jours';

/**
 * Délai à afficher : en heures (arrondies) s'il fait moins d'un jour,
 * sinon en jours avec une décimale.
 */
export function decomposerDelai(millisecondes: number): { valeur: number; unite: UniteDelai } {
  if (millisecondes >= UN_JOUR) {
    return { valeur: Math.round((millisecondes / UN_JOUR) * 10) / 10, unite: 'jours' };
  }
  const heures = Math.round(millisecondes / UNE_HEURE);
  if (heures < 1) return { valeur: 0, unite: 'moins-une-heure' };
  return { valeur: Math.min(heures, 23), unite: 'heures' };
}

/**
 * Vrai si le point a au moins un défaut et que tous ses défauts sont résolus.
 * Le point reste une réserve « Non conforme » : c'est une simple précision.
 */
export function defautsDuPointResolus(
  journal: readonly EvenementDefaut[],
  pointId: IdPoint,
): boolean {
  const duPoint = fichesActuelles(journal).filter(f => f.fiche.pointId === pointId);
  return duPoint.length > 0 && duPoint.every(f => estResolu(journal, f.defautId));
}
