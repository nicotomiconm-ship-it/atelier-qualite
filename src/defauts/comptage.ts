// Comptage erreurs / éléments d'une fiche de défaut.
// Porté de lib/defect-counting.ts et de defectCounts (lib/inspection/report.ts).
// Le comptage est descriptif : il n'entre jamais dans la note.

export const niveauxEffort = ['low', 'medium', 'high'] as const;
export type Effort = (typeof niveauxEffort)[number];

export const libelleEffort: Record<Effort, string> = {
  low: 'Faible',
  medium: 'Moyen',
  high: 'Élevé',
};

export interface Comptage {
  /** Nombre d'éléments touchés (ex. 10 fils). */
  affectedQuantity: number;
  /** Nombre d'erreurs retenues (ex. 1 erreur de fichier pour 10 étiquettes). */
  countedErrors: number;
  effort?: Effort;
  reason: string;
}

export const comptageParDefaut = (): Comptage => ({
  affectedQuantity: 1,
  countedErrors: 1,
  reason: '',
});

export type CodeErreurComptage = 'comptage-invalide' | 'justification-comptage';

export class ErreurComptage extends Error {
  constructor(public readonly code: CodeErreurComptage) {
    super('Comptage refusé : ' + code);
  }
}

const clesPermises = ['affectedQuantity', 'countedErrors', 'effort', 'reason'];

function entierPositif(valeur: unknown): boolean {
  return Number.isSafeInteger(valeur) && (valeur as number) > 0;
}

function verifierForme(valeur: unknown): asserts valeur is Comptage {
  const objet = valeur as Record<string, unknown> | null;
  const valide =
    objet !== null
    && typeof objet === 'object'
    && !Array.isArray(objet)
    && Object.keys(objet).every(cle => clesPermises.includes(cle))
    && entierPositif(objet.affectedQuantity)
    && entierPositif(objet.countedErrors)
    && (objet.effort === undefined || (niveauxEffort as readonly unknown[]).includes(objet.effort))
    && (objet.reason === undefined
      || (typeof objet.reason === 'string' && objet.reason.length <= 4000));
  if (!valide) throw new ErreurComptage('comptage-invalide');
}

export interface ComptagePrepare {
  changed: boolean;
  counting: Comptage;
  initialCounting: Comptage;
}

/**
 * Vérifie un comptage. Une justification est exigée si, à la création, les
 * erreurs comptées diffèrent de 1, ou si l'on modifie ensuite l'un des deux
 * nombres. Le comptage initial n'est jamais modifié.
 */
export function preparerComptage(
  saisie: unknown,
  precedent?: { counting: Comptage; initialCounting: Comptage },
): ComptagePrepare {
  const valeur = saisie === undefined ? comptageParDefaut() : saisie;
  verifierForme(valeur);
  const counting: Comptage = {
    affectedQuantity: valeur.affectedQuantity,
    countedErrors: valeur.countedErrors,
    ...(valeur.effort ? { effort: valeur.effort } : {}),
    reason: (valeur.reason ?? '').trim(),
  };
  const ancien = precedent?.counting;
  const nombresChanges = precedent
    ? !ancien
      || ancien.affectedQuantity !== counting.affectedQuantity
      || ancien.countedErrors !== counting.countedErrors
    : counting.countedErrors !== 1;
  if (nombresChanges && !counting.reason) throw new ErreurComptage('justification-comptage');
  const changed =
    !ancien
    || ancien.affectedQuantity !== counting.affectedQuantity
    || ancien.countedErrors !== counting.countedErrors
    || ancien.effort !== counting.effort
    || ancien.reason !== counting.reason;
  return {
    changed,
    counting,
    initialCounting: precedent ? precedent.initialCounting : { ...counting },
  };
}

export interface Totaux {
  /** Nombre de fiches. */
  sheets: number;
  affected: number;
  technicalErrors: number;
  /** Fiches sans comptage valide. */
  unknown: number;
  open: number;
  blocking: number;
}

/** Totaux d'une liste de fiches (état actuel de chaque fiche). */
export function totauxDefauts(
  fiches: readonly { counting?: Partial<Comptage>; state?: string; blocking?: boolean }[],
): Totaux {
  let affected = 0;
  let technicalErrors = 0;
  let unknown = 0;
  for (const fiche of fiches) {
    const c = fiche.counting;
    if (c && entierPositif(c.affectedQuantity) && entierPositif(c.countedErrors)) {
      affected += c.affectedQuantity!;
      technicalErrors += c.countedErrors!;
    } else {
      unknown++;
    }
  }
  return {
    sheets: fiches.length,
    affected,
    technicalErrors,
    unknown,
    open: fiches.filter(f => f.state !== 'Clôturé').length,
    blocking: fiches.filter(f => f.blocking && f.state !== 'Clôturé').length,
  };
}
