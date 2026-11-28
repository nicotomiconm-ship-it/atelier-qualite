// Traduction français → roumain par dictionnaire statique, sans service en ligne.
// La clé est la phrase française exacte ; le français s'affiche tel quel.
import roAncien from './ro-ancien.json';
import roV2 from './ro-v2.json';
import type { Langue } from '../stockage/reglages';

export type { Langue };

/** Les traductions de la V2 complètent ou remplacent celles de l'ancienne version. */
const dictionnaire: Record<string, string> = { ...roAncien, ...roV2 };

export type Valeurs = Record<string, string | number>;

/** Remplace {nom} par sa valeur. */
function inserer(texte: string, valeurs?: Valeurs): string {
  if (!valeurs) return texte;
  return texte.replace(/\{(\w+)\}/g, (tout, nom: string) =>
    nom in valeurs ? String(valeurs[nom]) : tout,
  );
}

/** Traduction d'une phrase, en gardant les espaces avant et après. */
function traduirePhrase(texte: string): string {
  const coeur = texte.trim();
  const traduit = dictionnaire[coeur];
  if (traduit !== undefined) {
    const avant = texte.slice(0, texte.length - texte.trimStart().length);
    const apres = texte.slice(texte.trimEnd().length);
    return avant + traduit + apres;
  }
  // Règle reprise de l'ancienne version : « 3 tableaux » → « 3 » + traduction.
  const compte = coeur.match(/^(\d+(?:[.,]\d+)?)\s+(.+)$/);
  const suite = compte?.[2] !== undefined ? dictionnaire[compte[2]] : undefined;
  if (compte && suite !== undefined) return compte[1] + ' ' + suite;
  return texte;
}

export function traduire(langue: Langue, texte: string, valeurs?: Valeurs): string {
  const phrase = langue === 'fr' ? texte : traduirePhrase(texte);
  return inserer(phrase, valeurs);
}

export function aUneTraduction(texte: string): boolean {
  return dictionnaire[texte.trim()] !== undefined;
}

export function langueParDefaut(languesNavigateur: readonly string[]): Langue {
  return languesNavigateur[0]?.toLowerCase().startsWith('ro') ? 'ro' : 'fr';
}
