// Notation sur 100 et contrôle des attributions.
// Portée À L'IDENTIQUE de lib/quality-rating.ts : mêmes poids, même formule,
// mêmes raisons. Décision P1 : calculée mais pas montrée à l'assistant.
// Ne rien changer ici sans l'accord du technicien qualité.

export const niveauxGravite = ['Mineur', 'Modéré', 'Majeur', 'Critique'] as const;
export type Gravite = (typeof niveauxGravite)[number];

/** Points retirés à la note pour chaque défaut. */
export const poidsGravite: Record<Gravite, number> = {
  Mineur: 1,
  Modéré: 3,
  Majeur: 8,
  Critique: 20,
};

export const rangGravite: Record<Gravite, number> = {
  Mineur: 1,
  Modéré: 2,
  Majeur: 3,
  Critique: 4,
};

export const zonesTravail = {
  panel: 'Panneau',
  door: 'Porte',
  interconnection: 'Câblage panneau–porte',
} as const;
export type ZoneTravail = keyof typeof zonesTravail;

export const causes = [
  'À déterminer',
  'Réalisation',
  'Conception',
  'Programmation',
  'Matériel',
  'Autre',
] as const;
export type Cause = (typeof causes)[number];

export interface Intervenant {
  employeeId: string;
  tasks: string[];
}

/** Défaut tel que la notation le lit (mêmes noms de champs que l'ancienne version). */
export interface DefautNote {
  severity?: string;
  cause?: string;
  employeeId?: string;
  workArea?: string;
  attributionConfirmed?: boolean;
}

export interface InstantaneNote {
  contributors?: Intervenant[];
  employeeId?: string;
  defects?: DefautNote[];
  ratingValidation?: { withReservations?: boolean };
}

function estGravite(valeur: unknown): valeur is Gravite {
  return (niveauxGravite as readonly unknown[]).includes(valeur);
}

/** Intervenants d'un tableau : liste explicite, ou salarié unique historique. */
export function intervenants(donnees: InstantaneNote): Intervenant[] {
  if (Array.isArray(donnees.contributors)) return donnees.contributors;
  return donnees.employeeId ? [{ employeeId: donnees.employeeId, tasks: [] }] : [];
}

export interface Note {
  score: number;
  penalty: number;
  count: number;
  counts: Record<Gravite, number>;
  mean: number | null;
  maxSeverity: Gravite | null;
}

/**
 * Note = max(0, 100 − somme des poids). Une gravité absente ou inconnue
 * compte comme « Majeur ». Le comptage erreurs/éléments n'intervient pas.
 */
export function calculerNote(defauts: readonly DefautNote[]): Note {
  const counts: Record<Gravite, number> = { Mineur: 0, Modéré: 0, Majeur: 0, Critique: 0 };
  let penalty = 0;
  let totalRang = 0;
  let maximum = 0;
  for (const defaut of defauts) {
    const gravite: Gravite = estGravite(defaut.severity) ? defaut.severity : 'Majeur';
    counts[gravite]++;
    penalty += poidsGravite[gravite];
    totalRang += rangGravite[gravite];
    maximum = Math.max(maximum, rangGravite[gravite]);
  }
  return {
    score: Math.max(0, 100 - penalty),
    penalty,
    count: defauts.length,
    counts,
    mean: defauts.length ? totalRang / defauts.length : null,
    maxSeverity: maximum ? niveauxGravite[maximum - 1]! : null,
  };
}

export interface ProblemeAttribution {
  index: number;
  defect: DefautNote | null;
  reasons: string[];
}

function raisonsDuDefaut(instantane: InstantaneNote, defaut: DefautNote): string[] {
  const liste = intervenants(instantane);
  const raisons: string[] = [];
  if (!defaut.cause || defaut.cause === 'À déterminer') {
    raisons.push('Origine du défaut à déterminer');
  }
  if (defaut.cause !== 'Réalisation') return raisons;
  if (!defaut.employeeId) raisons.push('Employé responsable à sélectionner');
  if (!defaut.attributionConfirmed) raisons.push('Attribution à confirmer');
  if (instantane.contributors) {
    const personne = liste.find(c => c.employeeId === defaut.employeeId);
    if (!defaut.workArea) raisons.push('Partie du tableau à préciser');
    if (defaut.employeeId && !personne) {
      raisons.push('Employé absent des intervenants de ce tableau');
    } else if (personne && defaut.workArea && !personne.tasks.includes(defaut.workArea)) {
      raisons.push('Tâche non affectée à cet employé');
    }
  }
  return raisons;
}

/** Les mêmes vérifications servent au diagnostic et à la note individuelle. */
export function problemesAttribution(
  instantane: InstantaneNote,
  employeeId?: string,
): ProblemeAttribution[] {
  const liste = intervenants(instantane);
  if (employeeId !== undefined && !liste.some(c => c.employeeId === employeeId)) {
    return [{ index: -1, defect: null, reasons: ['Employé absent du bilan initial'] }];
  }
  return (instantane.defects ?? []).flatMap((defaut, index) => {
    const reasons = raisonsDuDefaut(instantane, defaut);
    return reasons.length ? [{ index, defect: defaut, reasons }] : [];
  });
}

/**
 * Note individuelle : défauts de cause Réalisation, attribués au salarié,
 * attribution confirmée. Pas de note s'il reste un problème d'attribution,
 * sauf note validée avec réserves.
 */
export function noteSalarie(instantane: InstantaneNote, employeeId: string): number | null {
  if (!intervenants(instantane).some(c => c.employeeId === employeeId)) return null;
  const avecReserves = instantane.ratingValidation?.withReservations === true;
  if (!avecReserves && problemesAttribution(instantane, employeeId).length) return null;
  const retenus = (instantane.defects ?? []).filter(
    d =>
      d.cause === 'Réalisation'
      && d.employeeId === employeeId
      && d.attributionConfirmed
      && (!avecReserves || !problemesAttribution({ ...instantane, defects: [d] }).length),
  );
  return calculerNote(retenus).score;
}
