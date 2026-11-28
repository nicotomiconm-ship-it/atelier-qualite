// Tests repris de scripts/verification-finalisation.test.mjs.
import { describe, expect, it } from 'vitest';
import { ajouterResultat, type EvenementResultat } from '../controle/resultats';
import type { IdPoint } from '../controle/programme';
import {
  constaterDefaut,
  correctionActive,
  declarerCorrection,
  validerCorrection,
  type EvenementDefaut,
} from '../defauts/journal';
import {
  bilanActuel,
  ErreurBilan,
  etatVerification,
  reprendreVerification,
  resumeBilan,
  statutVerification,
  terminerVerification,
  type DonneesBilan,
  type EvenementBilan,
} from './bilan';

let minute = 0;
const ctx = () => {
  minute++;
  const le = new Date(Date.UTC(2026, 10, 29, 8, minute)).toISOString();
  return { id: 'b' + minute, le, auteur: 'VF-01' };
};
const info = { realisation: 'complet' as const, realisePar: 'TB-01' };
const vide = { reserves: '' };

function constat(description: string, severity: string) {
  return constaterDefaut([], 'd1', { description, severity }, info, ctx());
}
const points: IdPoint[] = [
  'atelier-apparatus',
  'atelier-tightening',
  'atelier-sections',
  'atelier-continuity',
];

function donnees(
  resultats: EvenementResultat[] = [],
  defauts: EvenementDefaut[] = [],
  bilans: EvenementBilan[] = [],
): DonneesBilan {
  const reference = 'Station fictive 1 · ES26-001A';
  return { reference, realisateurs: 'TB-01', resultats, defauts, bilans };
}

function tousConformes(): EvenementResultat[] {
  return points.reduce<EvenementResultat[]>(
    (journal, point) => ajouterResultat(journal, point, { resultat: 'conforming' }, ctx()),
    [],
  );
}

function defautResolu(): EvenementDefaut[] {
  let journal = constat('Fils inversés', 'Mineur');
  journal = declarerCorrection(journal, 'd1', { description: 'Fils remis' }, ctx());
  return validerCorrection(journal, 'd1', {
    correctionId: correctionActive(journal, 'd1')!.id,
    resultat: 'accepted',
    description: 'OK',
  }, ctx());
}

function code(action: () => unknown): string {
  try {
    action();
  } catch (erreur) {
    if (erreur instanceof ErreurBilan) return erreur.code;
    throw erreur;
  }
  return 'aucune erreur';
}

describe('bilan de fin', () => {
  it('quatre résultats conformes et aucun défaut : terminé sans réserve', () => {
    const bilans = terminerVerification(donnees(tousConformes()), vide, ctx());
    expect(bilans).toHaveLength(1);
    expect(bilans[0]!.resume).toMatchObject({
      withReservations: false,
      nonConformities: 0,
      verifier: 'VF-01',
    });
  });

  it('tous conformes et défaut résolu : RAS ou neutre ne créent pas de réserve', () => {
    for (const observation of ['', 'RAS', 'Contrôle réalisé ce matin']) {
      const d = donnees(tousConformes(), defautResolu());
      const resume = resumeBilan(d, 'VF-01', ctx().le, '', observation);
      expect(resume).toMatchObject({
        withReservations: false,
        resolved: 1,
        open: 0,
        technicalDefects: 1,
        affectedElements: 1,
        observation,
      });
    }
  });

  it('une réserve écrite rend le bilan « avec réserves »', () => {
    const reserve = 'Réserve technique explicite';
    const resume = resumeBilan(donnees(tousConformes()), 'VF-01', ctx().le, reserve, 'RAS');
    expect(resume.withReservations).toBe(true);
    expect(resume.reservations).toContain('Réserve technique explicite');
    expect(resume.reservations).not.toContain('RAS');
  });

  it('un point Non conforme reste une réserve même si son défaut est corrigé', () => {
    const resultats = ajouterResultat(tousConformes(), 'atelier-apparatus', {
      resultat: 'nonconforming',
      motifCorrection: 'Appareil encore différent',
    }, ctx());
    const resume = resumeBilan(donnees(resultats, defautResolu()), 'VF-01', ctx().le, '');
    expect(resume.withReservations).toBe(true);
    expect(resume.resolved).toBe(1);
    expect(resume.reservationDetails).toContainEqual(
      expect.objectContaining({ kind: 'nonconforming', pointId: 'atelier-apparatus' }),
    );
  });

  it('Non vérifié transmet son motif ; À faire reste distinct', () => {
    let resultats = tousConformes().filter(e => e.point !== 'atelier-apparatus');
    resultats = ajouterResultat(resultats, 'atelier-continuity', {
      resultat: 'unverified',
      justification: 'Liaison X4:3 inaccessible',
      motifCorrection: 'Accès impossible',
    }, ctx());
    const resume = resumeBilan(donnees(resultats), 'VF-01', ctx().le, '');
    expect(resume.reservationDetails).toContainEqual(
      expect.objectContaining({ kind: 'todo', pointId: 'atelier-apparatus' }),
    );
    expect(resume.reservationDetails).toContainEqual(
      expect.objectContaining({ kind: 'unverified', text: 'Liaison X4:3 inaccessible' }),
    );
    expect(resume.reservations).toBe('Liaison X4:3 inaccessible');
    expect(resume.unverifiedPoints).toBe(2);
  });

  it('un défaut ouvert est une réserve', () => {
    const defauts = constat('Embout absent', 'Critique');
    const resume = resumeBilan(donnees(tousConformes(), defauts), 'VF-01', ctx().le, '');
    expect(resume).toMatchObject({ open: 1, blockingOpen: 1, withReservations: true });
    expect(resume.reservationDetails).toContainEqual(
      expect.objectContaining({ kind: 'defect', text: 'Embout absent' }),
    );
  });
});

describe('journal des bilans', () => {
  it('exige du travail, refuse un second bilan sans reprise, garde les versions', () => {
    expect(code(() => terminerVerification(donnees(), vide, ctx()))).toBe('aucun-travail');
    const resultats = tousConformes();
    let bilans = terminerVerification(donnees(resultats), vide, ctx());
    const avec = () => donnees(resultats, [], bilans);
    expect(statutVerification(avec())).toBe('done');
    expect(code(() => terminerVerification(avec(), vide, ctx()))).toBe('deja-termine');

    const premier = structuredClone(bilans[0]);
    expect(code(() => reprendreVerification(avec(), ' ', ctx()))).toBe('motif-reprise');
    bilans = reprendreVerification(donnees(resultats, [], bilans), 'Nouvelle visite', ctx());
    expect(bilans[1]).toMatchObject({ type: 'reprise', version: 2, travailApres: premier!.le });
    // Rouvert sans nouveau travail : « En cours », comme l'ancienne version.
    expect(statutVerification(donnees(resultats, [], bilans))).toBe('progress');

    // Reprise sans nouveau travail : rien à terminer.
    expect(etatVerification(donnees(resultats, [], bilans)).travail).toBe(false);
    expect(code(() => terminerVerification(avec(), vide, ctx()))).toBe('aucun-travail');

    const corrige = ajouterResultat(resultats, 'atelier-sections', {
      resultat: 'not-applicable',
      justification: 'Pas de puissance',
      motifCorrection: 'Revu sur place',
    }, ctx());
    const saisie = { reserves: '', observation: 'RAS' };
    bilans = terminerVerification(donnees(corrige, [], bilans), saisie, ctx());
    expect(bilans[2]).toMatchObject({ type: 'fin', version: 2, session: bilans[1]!.session });
    expect(bilans[0]).toEqual(premier);
    expect(bilanActuel(donnees(corrige, [], bilans))?.id).toBe(bilans[2]!.id);
  });

  it('statuts : À faire, En cours, Prêt à terminer, avec réserves', () => {
    expect(statutVerification(donnees())).toBe('todo');
    const un = ajouterResultat([], 'atelier-apparatus', { resultat: 'conforming' }, ctx());
    expect(statutVerification(donnees(un))).toBe('progress');
    const bilans = terminerVerification(donnees(un), { reserves: '' }, ctx());
    expect(statutVerification(donnees(un, [], bilans))).toBe('reserve');
  });
});
