// Contenu des blocs « À l'arrivée (premier contrôle) » et « Remise en conformité »,
// commun au bilan, au rapport imprimable et à la feuille Synthèse d'Excel.
// Aucune note n'est affichée (D2) : un profil de gravité à la place.
// Les libellés restent en français ; la traduction se fait à l'affichage.
import type { EvenementBilan } from './bilan';
import type { EvenementDefaut } from '../defauts/journal';
import type { Gravite } from '../notation/notation';
import { premierControle, type PremierControle } from '../notation/premier-controle';
import { decomposerDelai, remiseEnConformite, type RemiseEnConformite } from './conformite';

export type Ligne = [libelle: string, valeur: string | number];
export type LigneTableauProfil = [libelle: string, defauts: number, erreurs: number];
type Traduire = (texte: string, valeurs?: Record<string, string | number>) => string;

export const TITRE_ARRIVEE = 'À l’arrivée (premier contrôle)';
export const TITRE_CONFORMITE = 'Remise en conformité';
export const MENTION_PROVISOIRE = 'Provisoire, avant la fin de la vérification';
export const AIDE_ARRIVEE =
  'Seuls les défauts constatés jusqu’au premier « Terminer la vérification » comptent ici.';
/** En-têtes des colonnes du profil. */
export const COLONNES_PROFIL = ['Gravité', 'Défauts', 'Erreurs comptées'] as const;

/** Du plus grave au moins grave ; les quatre lignes sont toujours montrées. */
export const ORDRE_GRAVITES: readonly Gravite[] = ['Critique', 'Majeur', 'Modéré', 'Mineur'];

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

/** Une ligne par gravité, puis le total. */
export function lignesProfil(premier: PremierControle): LigneTableauProfil[] {
  const lignes: LigneTableauProfil[] = ORDRE_GRAVITES.map(gravite => [
    gravite,
    premier.profil[gravite].defauts,
    premier.profil[gravite].erreurs,
  ]);
  lignes.push(['Total', premier.defauts, premier.erreurs]);
  return lignes;
}

/** Sous le profil : éléments, bloquants, et défauts trouvés après s'il y en a. */
export function lignesArrivee(premier: PremierControle): Ligne[] {
  const lignes: Ligne[] = [
    ['Éléments concernés', premier.elements],
    ['Défauts bloquants', premier.bloquants],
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
