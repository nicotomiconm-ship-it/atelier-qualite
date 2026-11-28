// Tests repris des attentes de scripts/defect-counting.test.mjs.
import { describe, expect, it } from 'vitest';
import { frequencesDefauts, NON_CLASSE } from './catalogue';
import { ErreurComptage, preparerComptage, totauxDefauts } from './comptage';

function codeErreur(action: () => unknown): string {
  try {
    action();
  } catch (erreur) {
    if (erreur instanceof ErreurComptage) return erreur.code;
    throw erreur;
  }
  return 'aucune erreur';
}

describe('comptage erreurs / éléments', () => {
  it('refuse les valeurs non entières, nulles, négatives, textuelles, efforts inconnus', () => {
    const invalides = [
      { affectedQuantity: 1.5, countedErrors: 1 },
      { affectedQuantity: 0, countedErrors: 1 },
      { affectedQuantity: 1, countedErrors: -2 },
      { affectedQuantity: '3', countedErrors: 1 },
      { affectedQuantity: 1, countedErrors: 1, effort: 'extreme' },
      { affectedQuantity: 1, countedErrors: 1, autre: true },
      null,
      [],
    ];
    for (const valeur of invalides) {
      expect(codeErreur(() => preparerComptage(valeur))).toBe('comptage-invalide');
    }
  });

  it('vaut 1 / 1 par défaut, sans justification', () => {
    const prepare = preparerComptage(undefined);
    expect(prepare.counting).toEqual({ affectedQuantity: 1, countedErrors: 1, reason: '' });
    expect(prepare.initialCounting).toEqual(prepare.counting);
  });

  it('exige une justification si les erreurs diffèrent de 1 à la création', () => {
    const sans = () => preparerComptage({ affectedQuantity: 10, countedErrors: 10, reason: ' ' });
    expect(codeErreur(sans)).toBe('justification-comptage');
    const dixEtiquettes = preparerComptage({ affectedQuantity: 10, countedErrors: 1, reason: '' });
    expect(dixEtiquettes.counting.countedErrors).toBe(1);
  });

  it('garde le comptage initial et exige une justification pour le modifier', () => {
    const initial = preparerComptage(undefined);
    const precedent = { counting: initial.counting, initialCounting: initial.initialCounting };
    const sans = () => preparerComptage({ affectedQuantity: 10, countedErrors: 10 }, precedent);
    expect(codeErreur(sans)).toBe('justification-comptage');
    const modifie = preparerComptage(
      { affectedQuantity: 10, countedErrors: 10, effort: 'high', reason: 'Dix fils inversés' },
      precedent,
    );
    expect(modifie).toMatchObject({ changed: true, initialCounting: initial.initialCounting });
    expect(modifie.counting).toEqual({
      affectedQuantity: 10,
      countedErrors: 10,
      effort: 'high',
      reason: 'Dix fils inversés',
    });
  });

  it('additionne erreurs et éléments par fiche, sans toucher aux gravités', () => {
    const totaux = totauxDefauts([
      { counting: { affectedQuantity: 10, countedErrors: 1 }, state: 'Ouvert', blocking: true },
      { counting: { affectedQuantity: 10, countedErrors: 10 }, state: 'Clôturé', blocking: true },
      { state: 'À revérifier' },
    ]);
    expect(totaux).toEqual({
      sheets: 3,
      affected: 20,
      technicalErrors: 11,
      unknown: 1,
      open: 2,
      blocking: 1,
    });
  });
});

describe('catalogue', () => {
  it('range les types inconnus en « Non classé (historique) »', () => {
    const frequences = frequencesDefauts([
      { defectType: 'Fil absent' },
      { defectType: 'Fil absent' },
      { defectType: 'Ancien type' },
    ]);
    expect(frequences).toEqual([
      { libelle: 'Fil absent', nombre: 2, pourcentage: (2 / 3) * 100 },
      { libelle: NON_CLASSE, nombre: 1, pourcentage: (1 / 3) * 100 },
    ]);
  });
});
