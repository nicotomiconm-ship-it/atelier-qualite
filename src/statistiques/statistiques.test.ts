import { expect, it } from 'vitest';
import { terminerVerification } from '../bilan/bilan';
import { ajouterResultat } from '../controle/resultats';
import { constaterDefaut, correctionActive, declarerCorrection } from '../defauts/journal';
import { validerCorrection } from '../defauts/journal';
import { creerDossier, donneesBilan, type Dossier } from '../dossiers/modele';
import { calculerStatistiques } from './statistiques';

let n = 0;
const ctx = () => {
  n++;
  return { id: 'e' + n, le: new Date(Date.UTC(2026, 10, 29, 9, n)).toISOString(), auteur: 'VF-01' };
};

function dossier(id: string, schema: string): Dossier {
  return creerDossier({
    projet: 'PROJET-FICTIF',
    installation: 'Station ' + id,
    schema,
    realisation: 'complet',
    realisePar: 'TB-01',
    porte: '',
    verificateur: 'VF-01',
  }, { id, le: '2026-11-29T08:00:00.000Z' });
}

it('compte mes tableaux par statut et mes défauts par gravité et catégorie', () => {
  const vide = dossier('a', 'ES26-001A');

  const enCours = dossier('b', 'ES26-002A');
  enCours.resultats = ajouterResultat([], 'atelier-apparatus', { resultat: 'conforming' }, ctx());
  enCours.defauts = constaterDefaut([], 'f1', {
    description: 'Embout absent',
    severity: 'Majeur',
    category: 'Câblage',
  }, enCours, ctx());

  const termine = dossier('c', 'ES26-003A');
  termine.resultats = ajouterResultat([], 'atelier-tightening', { resultat: 'conforming' }, ctx());
  let defauts = constaterDefaut([], 'f2', {
    description: 'Repère absent',
    severity: 'Mineur',
    category: 'Repérage',
    defectType: 'Absence de repère',
  }, termine, ctx());
  defauts = declarerCorrection(defauts, 'f2', { description: 'Repère posé' }, ctx());
  defauts = validerCorrection(defauts, 'f2', {
    correctionId: correctionActive(defauts, 'f2')!.id,
    resultat: 'accepted',
    description: 'OK',
  }, ctx());
  termine.defauts = defauts;
  termine.bilans = terminerVerification(donneesBilan(termine), { reserves: '' }, ctx());

  const stats = calculerStatistiques([vide, enCours, termine]);
  expect(stats.tableaux).toBe(3);
  expect(stats.parStatut).toEqual({ todo: 1, progress: 1, ready: 0, done: 0, reserve: 1 });
  expect(stats.totaux).toMatchObject({ sheets: 2, technicalErrors: 2, open: 1 });
  expect(stats.resolus).toBe(1);
  expect(stats.parGravite.find(g => g.libelle === 'Majeur')).toEqual({
    libelle: 'Majeur',
    fiches: 1,
    erreurs: 1,
  });
  expect(stats.parCategorie.find(c => c.libelle === 'Repérage')?.fiches).toBe(1);
  expect(stats.parType.map(t => t.libelle)).toEqual(['Absence de repère', 'Autre défaut']);
});
