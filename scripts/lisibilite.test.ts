// Garde-fou de lisibilité demandé dans CLAUDE.md : aucune ligne de code
// de plus de 100 caractères.
import { readdirSync, readFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { expect, it } from 'vitest';

const RACINE = join(import.meta.dirname, '..');
const LONGUEUR_MAX = 100;
const extensions = new Set(['.ts', '.tsx', '.js', '.mjs', '.css', '.html']);
const dossiers = ['src', 'scripts', 'public'];
const fichiersRacine = ['vite.config.ts', 'index.html'];

function lister(dossier: string): string[] {
  return readdirSync(dossier, { withFileTypes: true }).flatMap(entree => {
    const chemin = join(dossier, entree.name);
    if (entree.isDirectory()) return lister(chemin);
    return extensions.has(extname(entree.name)) ? [chemin] : [];
  });
}

it('aucune ligne de code ne dépasse 100 caractères', () => {
  const fichiers = [
    ...dossiers.flatMap(dossier => lister(join(RACINE, dossier))),
    ...fichiersRacine.map(nom => join(RACINE, nom)),
  ];
  const tropLongues = fichiers.flatMap(fichier =>
    readFileSync(fichier, 'utf8')
      .split(/\r?\n/)
      .map((ligne, index) => ({ ligne, numero: index + 1 }))
      .filter(({ ligne }) => [...ligne].length > LONGUEUR_MAX)
      .map(({ numero }) => fichier.slice(RACINE.length + 1) + ':' + numero),
  );
  expect(tropLongues).toEqual([]);
});
