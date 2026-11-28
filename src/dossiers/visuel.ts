// Appréciation visuelle globale (facultative), indépendante des contrôles
// techniques et de la notation. Reprise de visual-appraisal.tsx.

export const valeursVisuel = ['very-good', 'good', 'fair', 'acceptable'] as const;
export type ValeurVisuel = (typeof valeursVisuel)[number];

export const libelleVisuel: Record<ValeurVisuel, string> = {
  'very-good': 'Très bien',
  good: 'Bien',
  fair: 'Moyen',
  acceptable: 'Passable',
};

/** Moyen et Passable s'affichent en safran. */
export function visuelAMarquer(valeur: ValeurVisuel): boolean {
  return valeur === 'fair' || valeur === 'acceptable';
}

export interface EvenementVisuel {
  id: string;
  valeur: ValeurVisuel;
  le: string;
  auteur: string;
}

export function dernierVisuel(journal: readonly EvenementVisuel[]): EvenementVisuel | undefined {
  return journal.at(-1);
}

export function ajouterVisuel(
  journal: readonly EvenementVisuel[],
  valeur: ValeurVisuel,
  contexte: { id: string; le: string; auteur: string },
): EvenementVisuel[] {
  if (!valeursVisuel.includes(valeur)) throw new Error('Appréciation inconnue.');
  return [...journal, { id: contexte.id, valeur, le: contexte.le, auteur: contexte.auteur }];
}
