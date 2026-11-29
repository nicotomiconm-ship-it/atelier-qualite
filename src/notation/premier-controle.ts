// Profil de gravité « au premier contrôle » d'un tableau (décisions D1 à D5,
// plan 4.1). Seuls les défauts constatés jusqu'au premier bilan « Terminer la
// vérification » comptent, dans l'état où ils étaient à ce moment-là.
// Tout se recalcule depuis les journaux : aucune donnée nouvelle n'est enregistrée.
// Aucune note n'est calculée ici (D2) ; calculerNote reste à part, non affichée (D3).
import type { EvenementBilan } from '../bilan/bilan';
import { fichesActuelles, type EvenementDefaut } from '../defauts/journal';
import { niveauxGravite, type Gravite } from './notation';

export type EtatPremierControle = 'provisoire' | 'fige';

/** Pour une gravité : nombre de défauts et total de leurs erreurs comptées. */
export interface LigneProfil {
  defauts: number;
  erreurs: number;
}

export type ProfilGravite = Record<Gravite, LigneProfil>;

export interface PremierControle {
  /** « provisoire » tant qu'aucun bilan de fin n'existe, puis « fige ». */
  etat: EtatPremierControle;
  /** Date du premier bilan de fin, s'il existe. */
  finLe?: string;
  profil: ProfilGravite;
  /** Nombre total de défauts du premier contrôle. */
  defauts: number;
  /** Total des erreurs comptées. */
  erreurs: number;
  /** Total des éléments concernés. */
  elements: number;
  /** Nombre de défauts bloquants. */
  bloquants: number;
  /** Défauts constatés après le premier bilan : affichés à part, hors profil. */
  trouvesApres: number;
}

function date(evenement: { le: string }): number {
  return Date.parse(evenement.le);
}

/** Même règle que calculerNote : gravité absente ou inconnue → « Majeur ». */
export function graviteRetenue(valeur: unknown): Gravite {
  const connue = (niveauxGravite as readonly unknown[]).includes(valeur);
  return connue ? (valeur as Gravite) : 'Majeur';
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

export function profilVide(): ProfilGravite {
  return {
    Mineur: { defauts: 0, erreurs: 0 },
    Modéré: { defauts: 0, erreurs: 0 },
    Majeur: { defauts: 0, erreurs: 0 },
    Critique: { defauts: 0, erreurs: 0 },
  };
}

type Resume = Pick<PremierControle, 'profil' | 'defauts' | 'erreurs' | 'elements' | 'bloquants'>;

function resumer(fiches: readonly EvenementDefaut[]): Resume {
  const resume: Resume = {
    profil: profilVide(),
    defauts: 0,
    erreurs: 0,
    elements: 0,
    bloquants: 0,
  };
  for (const { fiche } of fiches) {
    const ligne = resume.profil[graviteRetenue(fiche.severity)];
    ligne.defauts++;
    ligne.erreurs += fiche.counting.countedErrors;
    resume.defauts++;
    resume.erreurs += fiche.counting.countedErrors;
    resume.elements += fiche.counting.affectedQuantity;
    if (fiche.blocking) resume.bloquants++;
  }
  return resume;
}

/** Ce que l'écran doit montrer « à l'arrivée », avant ou après le premier bilan. */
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
