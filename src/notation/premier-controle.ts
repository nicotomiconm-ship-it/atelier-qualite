// Note « au premier contrôle » d'un tableau (décisions D1 à D5, plan 4.1).
// Seuls les défauts constatés jusqu'au premier bilan « Terminer la vérification »
// comptent, dans l'état où ils étaient à ce moment-là. Tout se recalcule depuis
// les journaux : aucune donnée nouvelle n'est enregistrée.
// La note elle-même vient de calculerNote, qui ne change pas (D5).
import type { EvenementBilan } from '../bilan/bilan';
import { fichesActuelles, type EvenementDefaut } from '../defauts/journal';
import { calculerNote, type Gravite } from './notation';

export type EtatPremierControle = 'provisoire' | 'fige';

export interface PremierControle {
  /** « provisoire » tant qu'aucun bilan de fin n'existe, puis « fige ». */
  etat: EtatPremierControle;
  /** Date du premier bilan de fin, s'il existe. */
  finLe?: string;
  /** Note du tableau sur 100. */
  note: number;
  /** Points retirés : somme des poids de gravité. */
  penalite: number;
  /** Nombre de défauts (fiches) du premier contrôle. */
  defauts: number;
  /** Nombre de défauts par gravité. */
  parGravite: Record<Gravite, number>;
  /** Total des erreurs comptées (n'entre pas dans la note, D4). */
  erreurs: number;
  /** Total des éléments concernés (n'entre pas dans la note, D4). */
  elements: number;
  /** Défauts constatés après le premier bilan : affichés, jamais notés. */
  trouvesApres: number;
}

function date(evenement: { le: string }): number {
  return Date.parse(evenement.le);
}

/** Le premier bilan « fin » : le plus ancien, quel que soit l'ordre du journal. */
export function premiereFin(bilans: readonly EvenementBilan[]): EvenementBilan | undefined {
  let premiere: EvenementBilan | undefined;
  for (const bilan of bilans) {
    if (bilan.type !== 'fin') continue;
    if (!premiere || date(bilan) < date(premiere)) premiere = bilan;
  }
  return premiere;
}

/** Date du constat de chaque défaut. */
function datesDesConstats(journal: readonly EvenementDefaut[]): Map<string, number> {
  const constats = new Map<string, number>();
  for (const evenement of journal) {
    if (evenement.type === 'constat') constats.set(evenement.defautId, date(evenement));
  }
  return constats;
}

/**
 * État de chaque défaut du premier contrôle à l'instant donné : son dernier
 * événement daté au plus tard à cet instant (gravité et comptage d'alors).
 */
function fichesALInstant(
  journal: readonly EvenementDefaut[],
  instant: number,
): EvenementDefaut[] {
  const constats = datesDesConstats(journal);
  const retenus = journal.filter(evenement => {
    const constat = constats.get(evenement.defautId);
    return constat !== undefined && constat <= instant && date(evenement) <= instant;
  });
  return fichesActuelles(retenus);
}

/** Nombre de défauts constatés après l'instant donné. */
function constatsApres(journal: readonly EvenementDefaut[], instant: number): number {
  const constats = [...datesDesConstats(journal).values()];
  return constats.filter(constat => constat > instant).length;
}

function resumer(
  fiches: readonly EvenementDefaut[],
): Omit<PremierControle, 'etat' | 'finLe' | 'trouvesApres'> {
  const note = calculerNote(fiches.map(evenement => evenement.fiche));
  let erreurs = 0;
  let elements = 0;
  for (const { fiche } of fiches) {
    erreurs += fiche.counting.countedErrors;
    elements += fiche.counting.affectedQuantity;
  }
  return {
    note: note.score,
    penalite: note.penalty,
    defauts: note.count,
    parGravite: note.counts,
    erreurs,
    elements,
  };
}

/** Ce que la note du tableau doit montrer, avant ou après le premier bilan. */
export function premierControle(
  defauts: readonly EvenementDefaut[],
  bilans: readonly EvenementBilan[],
): PremierControle {
  const fin = premiereFin(bilans);
  if (!fin) {
    return { etat: 'provisoire', ...resumer(fichesActuelles(defauts)), trouvesApres: 0 };
  }
  const instant = date(fin);
  return {
    etat: 'fige',
    finLe: fin.le,
    ...resumer(fichesALInstant(defauts, instant)),
    trouvesApres: constatsApres(defauts, instant),
  };
}
