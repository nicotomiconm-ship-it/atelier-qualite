import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { aUneTraduction, langueParDefaut, traduire } from './traduire';

const DOSSIER_SOURCES = join(import.meta.dirname, '..');

function fichiersEcrans(dossier: string): string[] {
  return readdirSync(dossier, { withFileTypes: true }).flatMap(entree => {
    const chemin = join(dossier, entree.name);
    if (entree.isDirectory()) return fichiersEcrans(chemin);
    const code = /\.tsx?$/.test(entree.name) && !/\.(test|d)\.ts$/.test(entree.name);
    return code ? [chemin] : [];
  });
}

/**
 * Textes affichés : chaînes entre apostrophes droites qui commencent par une
 * majuscule suivie d'une minuscule. Les morceaux reliés par « + » sont
 * recollés ; les messages techniques « Error('…') » et « super('…') » ne
 * sont pas affichés, ni les lignes d'import.
 */
function textesAffiches(source: string): string[] {
  const recolle = source
    .replace(/'\s*\+\s*\n?\s*'/g, '')
    .replace(/(Error|super)\('[^'\n]*'/g, '')
    .replace(/^import .*$/gm, '');
  const trouves = recolle.match(/'[A-ZÀ-Ý][a-zà-ÿ][^'\n]*'/g) ?? [];
  return trouves
    .map(texte => texte.slice(1, -1))
    // Noms techniques en un seul mot « CommeCeci » (ex. AbortError) : pas affichés.
    .filter(texte => !/^[A-Z][a-z]+[A-Z]\w*$/.test(texte));
}

describe('traduction', () => {
  it('garde le français tel quel', () => {
    expect(traduire('fr', 'Mes vérifications')).toBe('Mes vérifications');
  });

  it('traduit en roumain depuis le dictionnaire', () => {
    expect(traduire('ro', 'Mes vérifications')).toBe('Verificările mele');
    expect(traduire('ro', 'Non conforme')).toBe('Neconform');
  });

  it('garde les espaces autour et le texte inconnu', () => {
    expect(traduire('ro', '  Annuler ')).toBe('  Anulează ');
    expect(traduire('ro', 'Texte absent du dictionnaire')).toBe('Texte absent du dictionnaire');
  });

  it('traduit après un nombre et insère les valeurs', () => {
    expect(traduire('ro', '3 Tableaux')).toBe('3 Tablouri');
    const texte = 'Fichier vérifié : {dossiers} tableau(x), {photos} photo(s).';
    expect(traduire('fr', texte, { dossiers: 2, photos: 5 })).toBe(
      'Fichier vérifié : 2 tableau(x), 5 photo(s).',
    );
    expect(traduire('ro', texte, { dossiers: 2, photos: 5 })).toBe(
      'Fișier verificat: 2 tablou(ri), 5 fotografie(i).',
    );
  });

  it('traduit les modèles avec nombres que la recherche automatique ne voit pas', () => {
    const modeles = [
      '1 contrôle sur {total} renseigné',
      '{n} contrôles sur {total} renseignés',
      '1 point non vérifié',
      '{n} points non vérifiés',
      '1 conforme · 1 non applicable',
    ];
    expect(modeles.filter(modele => !aUneTraduction(modele))).toEqual([]);
    expect(traduire('ro', '{n} contrôles sur {total} renseignés', { n: 3, total: 4 })).toBe(
      '3 din 4 verificări completate',
    );
  });

  it('choisit le roumain seulement pour un navigateur en roumain', () => {
    expect(langueParDefaut(['ro-RO', 'en'])).toBe('ro');
    expect(langueParDefaut(['fr-FR'])).toBe('fr');
    expect(langueParDefaut([])).toBe('fr');
  });

  it('a une traduction roumaine pour chaque texte des écrans', () => {
    const manquants = fichiersEcrans(DOSSIER_SOURCES).flatMap(fichier =>
      textesAffiches(readFileSync(fichier, 'utf8'))
        .filter(texte => !aUneTraduction(texte))
        .map(texte => fichier.slice(DOSSIER_SOURCES.length + 1) + ' : ' + texte),
    );
    expect(manquants).toEqual([]);
  });
});
