// Lignes des blocs « Qualité à l'arrivée » et « Remise en conformité »,
// communes au bilan, au rapport imprimable et à la feuille Synthèse d'Excel.
// Les libellés restent en français ; la traduction se fait à l'affichage.
import type { EvenementBilan } from './bilan';
import type { EvenementDefaut } from '../defauts/journal';
import { premierControle, type PremierControle } from '../notation/premier-controle';
import { decomposerDelai, remiseEnConformite, type RemiseEnConformite } from './conformite';

export type Ligne = [libelle: string, valeur: string | number];
type Traduire = (texte: string, valeurs?: Record<string, string | number>) => string;

export const TITRE_QUALITE = 'Qualité à l’arrivée';
export const TITRE_CONFORMITE = 'Remise en conformité';
export const AIDE_QUALITE =
  'Note du tableau : seuls les défauts du premier contrôle comptent, jusqu’au premier '
  + '« Terminer la vérification ».';

export interface BlocsQualite {
  premier: PremierControle;
  conformite: RemiseEnConformite;
}

export function blocsQualite(
  defauts: readonly EvenementDefaut[],
  bilans: readonly EvenementBilan[],
): BlocsQualite {
  return { premier: premierControle(defauts, bilans), conformite: remiseEnConformite(defauts) };
}

/** « Note provisoire » avant le premier bilan, « Note du tableau » ensuite. */
export function libelleNote(premier: PremierControle): string {
  return premier.etat === 'provisoire' ? 'Note provisoire' : 'Note du tableau';
}

export function texteNote(premier: PremierControle): string {
  return premier.note + '/100';
}

/** Pénalité écrite avec un signe moins : « −9 », ou « 0 ». */
export function textePenalite(premier: PremierControle): string {
  return premier.penalite ? '−' + premier.penalite : '0';
}

export function lignesQualite(premier: PremierControle): Ligne[] {
  const lignes: Ligne[] = [
    ['Défauts', premier.defauts],
    ['Erreurs comptées', premier.erreurs],
    ['Éléments concernés', premier.elements],
    ['Pénalité', textePenalite(premier)],
  ];
  if (premier.trouvesApres > 0) {
    lignes.push(['Trouvés après le premier contrôle', premier.trouvesApres]);
  }
  return lignes;
}

/** Délai en texte : « 6 h », « 2,5 jours », « moins d’une heure », ou « — ». */
export function texteDelai(t: Traduire, millisecondes?: number): string {
  if (millisecondes === undefined) return '—';
  const { valeur, unite } = decomposerDelai(millisecondes);
  if (unite === 'moins-une-heure') return t('moins d’une heure');
  if (unite === 'heures') return t('{n} h', { n: valeur });
  const n = String(valeur).replace('.', ',');
  return t(valeur < 2 ? '{n} jour' : '{n} jours', { n });
}

export function lignesConformite(conformite: RemiseEnConformite, t: Traduire): Ligne[] {
  return [
    ['Défauts résolus', conformite.resolus],
    ['Défauts ouverts', conformite.ouverts],
    ['Bloquants ouverts', conformite.bloquantsOuverts],
    ['Délai moyen de correction', texteDelai(t, conformite.delaiMoyen)],
  ];
}
