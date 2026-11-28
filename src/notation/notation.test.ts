// Tests de la notation portée à l'identique (lib/quality-rating.ts).
import { describe, expect, it } from 'vitest';
import { calculerNote, noteSalarie, problemesAttribution, type DefautNote } from './notation';

const defaut = (severity: string, extra: Partial<DefautNote> = {}): DefautNote => ({
  severity,
  ...extra,
});

describe('note d’un tableau', () => {
  it('retire 1, 3, 8 et 20 points selon la gravité', () => {
    expect(calculerNote([]).score).toBe(100);
    expect(calculerNote([defaut('Mineur')]).score).toBe(99);
    expect(calculerNote([defaut('Modéré')]).score).toBe(97);
    expect(calculerNote([defaut('Majeur')]).score).toBe(92);
    expect(calculerNote([defaut('Critique')]).score).toBe(80);
    const melange = calculerNote([defaut('Mineur'), defaut('Modéré'), defaut('Critique')]);
    expect(melange).toMatchObject({ score: 76, penalty: 24, count: 3 });
  });

  it('ne descend jamais sous 0', () => {
    const six = Array.from({ length: 6 }, () => defaut('Critique'));
    expect(calculerNote(six)).toMatchObject({ score: 0, penalty: 120 });
  });

  it('compte une gravité inconnue ou absente comme Majeur', () => {
    const note = calculerNote([defaut('Inconnue'), {}]);
    expect(note).toMatchObject({ score: 84, maxSeverity: 'Majeur' });
    expect(note.counts).toEqual({ Mineur: 0, Modéré: 0, Majeur: 2, Critique: 0 });
  });

  it('donne le rang moyen et la gravité maximale', () => {
    const note = calculerNote([defaut('Mineur'), defaut('Critique')]);
    expect(note.mean).toBe(2.5);
    expect(note.maxSeverity).toBe('Critique');
    expect(calculerNote([]).mean).toBeNull();
    expect(calculerNote([]).maxSeverity).toBeNull();
  });
});

describe('attributions', () => {
  const intervenants = [
    { employeeId: 'a', tasks: ['panel'] },
    { employeeId: 'b', tasks: ['door'] },
  ];
  const confirme = (employeeId: string, workArea: string, severity = 'Mineur'): DefautNote => ({
    severity,
    cause: 'Réalisation',
    employeeId,
    workArea,
    attributionConfirmed: true,
  });

  it('liste les raisons qui empêchent une note', () => {
    const problemes = problemesAttribution({
      contributors: intervenants,
      defects: [
        { cause: 'À déterminer' },
        { cause: 'Réalisation' },
        confirme('c', 'panel'),
        confirme('a', 'door'),
        confirme('a', 'panel'),
      ],
    });
    expect(problemes.map(p => [p.index, p.reasons])).toEqual([
      [0, ['Origine du défaut à déterminer']],
      [1, ['Employé responsable à sélectionner', 'Attribution à confirmer',
        'Partie du tableau à préciser']],
      [2, ['Employé absent des intervenants de ce tableau']],
      [3, ['Tâche non affectée à cet employé']],
    ]);
  });

  it('signale un salarié absent du bilan initial', () => {
    const problemes = problemesAttribution({ contributors: intervenants, defects: [] }, 'x');
    expect(problemes).toEqual([
      { index: -1, defect: null, reasons: ['Employé absent du bilan initial'] },
    ]);
  });

  it('note un salarié sur ses seuls défauts confirmés', () => {
    const instantane = {
      contributors: intervenants,
      defects: [confirme('a', 'panel', 'Majeur'), confirme('b', 'door', 'Critique')],
    };
    expect(noteSalarie(instantane, 'a')).toBe(92);
    expect(noteSalarie(instantane, 'b')).toBe(80);
    expect(noteSalarie(instantane, 'inconnu')).toBeNull();
  });

  it('ne note pas s’il reste un problème, sauf validation avec réserves', () => {
    const aDeterminer = { severity: 'Critique', cause: 'À déterminer' };
    const defects = [confirme('a', 'panel', 'Majeur'), aDeterminer];
    expect(noteSalarie({ contributors: intervenants, defects }, 'a')).toBeNull();
    const avecReserves = {
      contributors: intervenants,
      defects,
      ratingValidation: { withReservations: true },
    };
    expect(noteSalarie(avecReserves, 'a')).toBe(92);
  });
});
