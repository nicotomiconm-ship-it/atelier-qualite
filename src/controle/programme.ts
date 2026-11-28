// Programme atelier : les quatre points fixes du parcours assistant.
// Repris de l'ancienne version (prototypes/browser-sync/atelier-checks.ts et
// la fixture du programme) : tous facultatifs, justification obligatoire
// pour « Non applicable ».

export type IdPoint =
  | 'atelier-apparatus'
  | 'atelier-tightening'
  | 'atelier-sections'
  | 'atelier-continuity';

export interface PointAtelier {
  id: IdPoint;
  ordre: number;
  titre: string;
  methode: 'visuelle' | 'raccordement-statique';
  justificationNonApplicableObligatoire: true;
}

export const ID_MATERIEL: IdPoint = 'atelier-apparatus';
export const ID_CONTINUITE: IdPoint = 'atelier-continuity';

export const PROGRAMME_ATELIER = { id: 'atelier', version: 1 } as const;

export const pointsAtelier: readonly PointAtelier[] = [
  {
    id: 'atelier-apparatus',
    ordre: 0,
    titre: 'Vérification du matériel',
    methode: 'visuelle',
    justificationNonApplicableObligatoire: true,
  },
  {
    id: 'atelier-tightening',
    ordre: 1,
    titre: 'Serrage des raccordements',
    methode: 'raccordement-statique',
    justificationNonApplicableObligatoire: true,
  },
  {
    id: 'atelier-sections',
    ordre: 2,
    titre: 'Sections des câbles',
    methode: 'visuelle',
    justificationNonApplicableObligatoire: true,
  },
  {
    id: 'atelier-continuity',
    ordre: 3,
    titre: 'Continuité globale du câblage',
    methode: 'raccordement-statique',
    justificationNonApplicableObligatoire: true,
  },
];

export interface EtapeAtelier {
  id: 'materiel' | 'serrage' | 'continuite';
  points: readonly IdPoint[];
  titre: string;
  titreCourt: string;
}

/** Les trois étapes techniques, après l'étape Visuel (facultative). */
export const etapesAtelier: readonly EtapeAtelier[] = [
  {
    id: 'materiel',
    points: ['atelier-apparatus'],
    titre: 'Vérification du matériel',
    titreCourt: 'Matériel',
  },
  {
    id: 'serrage',
    points: ['atelier-tightening', 'atelier-sections'],
    titre: 'Serrage et sections des câbles',
    titreCourt: 'Serrage et sections',
  },
  {
    id: 'continuite',
    points: ['atelier-continuity'],
    titre: 'Continuité du câblage',
    titreCourt: 'Continuité',
  },
];

/** Libellé court du bouton de choix d'un point dans son étape. */
export const libelleChoixPoint: Record<IdPoint, string> = {
  'atelier-apparatus': 'Vérification du matériel',
  'atelier-tightening': 'Serrage',
  'atelier-sections': 'Sections des câbles',
  'atelier-continuity': 'Continuité globale du câblage',
};

/** Aide affichée sous le titre de chaque point. */
export const aidePoint: Record<IdPoint, string> = {
  'atelier-apparatus':
    'Vérifiez l’emplacement et le type de chaque appareil. Exemple de défaut : '
    + 'RCBO C6 à la place d’un MCB C6. Signalez un appareil manquant puis poursuivez '
    + 'les contrôles possibles.',
  'atelier-tightening':
    'Vérifiez le serrage des raccordements et signalez les écarts constatés.',
  'atelier-sections':
    'Vérifiez les sections utilisées. La saisie systématique des sections est facultative.',
  'atelier-continuity':
    'Enregistrez un résultat global. Si une liaison est impossible à vérifier, '
    + 'choisissez Non vérifié et indiquez son repère et la raison.',
};

export function trouverPoint(id: string): PointAtelier | undefined {
  return pointsAtelier.find(point => point.id === id);
}

export function etapeDuPoint(id: IdPoint): EtapeAtelier {
  const etape = etapesAtelier.find(e => e.points.includes(id));
  if (!etape) throw new Error('Point sans étape : ' + id);
  return etape;
}
