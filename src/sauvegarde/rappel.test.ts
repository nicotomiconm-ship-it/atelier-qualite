import { expect, it } from 'vitest';
import { ajouterResultat } from '../controle/resultats';
import { creerDossier, type Dossier } from '../dossiers/modele';
import { motifRappel } from './rappel';

const JOUR = 24 * 60 * 60 * 1000;
const MAINTENANT = Date.parse('2026-11-29T12:00:00.000Z');

function dossier(): Dossier {
  return creerDossier({
    projet: 'PROJET-FICTIF',
    installation: 'Station fictive 1',
    schema: 'ES26-001A',
    realisation: 'complet',
    realisePar: 'TB-01',
    porte: '',
    verificateur: 'VF-01',
  }, { id: 'd1', le: '2026-11-20T08:00:00.000Z' });
}

function avecTravail(): Dossier {
  const d = dossier();
  d.resultats = ajouterResultat([], 'atelier-apparatus', { resultat: 'conforming' }, {
    id: 'r1', le: '2026-11-20T09:00:00.000Z', auteur: 'VF-01',
  });
  return d;
}

const ilYa = (jours: number) => new Date(MAINTENANT - jours * JOUR).toISOString();

it('ne rappelle rien tant qu’aucun travail n’est enregistré', () => {
  expect(motifRappel([], undefined, MAINTENANT)).toBeUndefined();
  expect(motifRappel([dossier()], undefined, MAINTENANT)).toBeUndefined();
});

it('rappelle si jamais sauvegardé ou si la sauvegarde a plus de 7 jours', () => {
  expect(motifRappel([avecTravail()], undefined, MAINTENANT)).toBe('jamais');
  expect(motifRappel([avecTravail()], ilYa(6), MAINTENANT)).toBeUndefined();
  expect(motifRappel([avecTravail()], ilYa(8), MAINTENANT)).toBe('ancienne');
});

it('rappelle dès qu’une vérification est terminée après la dernière sauvegarde', () => {
  const d = avecTravail();
  d.bilans = [{
    id: 'b1', session: 'b1', version: 1, type: 'fin', le: ilYa(1), auteur: 'VF-01', motif: '',
  }];
  expect(motifRappel([d], ilYa(2), MAINTENANT)).toBe('bilan');
  expect(motifRappel([d], ilYa(0.5), MAINTENANT)).toBeUndefined();
});
