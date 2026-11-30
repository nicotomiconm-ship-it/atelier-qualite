import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { pluriels } from './pluriels';
import {
  aUneTraduction,
  formeRoumaine,
  langueParDefaut,
  traduire,
  traduirePluriel,
} from './traduire';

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
    expect(traduire('fr', 'Rapport du {jour}', { jour: '29/11' })).toBe('Rapport du 29/11');
  });

  it('traduit les modèles avec nombres que la recherche automatique ne voit pas', () => {
    expect(aUneTraduction('1 conforme · 1 non applicable')).toBe(true);
  });

  it('a un singulier et deux pluriels roumains pour chaque texte accordé', () => {
    const incomplets = Object.values(pluriels).filter(modele =>
      !aUneTraduction(modele.un)
      || traduirePluriel('ro', 2, modele) === traduirePluriel('ro', 20, modele)
      || modele.un.includes('(') || modele.plusieurs.includes('('));
    expect(incomplets).toEqual([]);
  });
});

describe('pluriels', () => {
  it('français : singulier pour 0 et 1, pluriel à partir de 2', () => {
    expect(traduirePluriel('fr', 0, pluriels.defauts)).toBe('0 défaut');
    expect(traduirePluriel('fr', 1, pluriels.defauts)).toBe('1 défaut');
    expect(traduirePluriel('fr', 2, pluriels.defauts)).toBe('2 défauts');
    expect(traduirePluriel('fr', 12, pluriels.erreursComptees)).toBe('12 erreurs comptées');
  });

  it('roumain : 1 ; 0 et de 2 à 19 ; à partir de 20 avec « de »', () => {
    const ro = (n: number) => traduirePluriel('ro', n, pluriels.defauts);
    expect(ro(1)).toBe('1 defect');
    expect(ro(0)).toBe('0 defecte');
    expect(ro(2)).toBe('2 defecte');
    expect(ro(19)).toBe('19 defecte');
    expect(ro(20)).toBe('20 de defecte');
    expect(ro(100)).toBe('100 de defecte');
    expect(ro(101)).toBe('101 defecte');
    expect(ro(119)).toBe('119 defecte');
    expect(ro(120)).toBe('120 de defecte');
  });

  it('roumain : forme choisie selon le nombre', () => {
    expect([1, 0, 5, 19, 20, 21, 102, 1000].map(formeRoumaine)).toEqual([
      'un', 'quelques', 'quelques', 'quelques', 'avec-de', 'avec-de', 'quelques', 'avec-de',
    ]);
  });

  it('insère les autres valeurs', () => {
    const texte = traduirePluriel('fr', 4, pluriels.controlesFaits, { faits: 0 });
    expect(texte).toBe('0 sur 4 contrôles faits');
    expect(traduirePluriel('ro', 4, pluriels.controlesFaits, { faits: 0 })).toBe(
      '0 din 4 verificări efectuate',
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
