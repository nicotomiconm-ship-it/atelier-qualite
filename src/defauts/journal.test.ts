// Tests repris des attentes de simple-defect-validation, defect-counting et
// shared-defects (ancienne version), pour un seul utilisateur.
import { describe, expect, it } from 'vitest';
import {
  attributionProposee,
  constaterDefaut,
  correctionActive,
  declarerCorrection,
  ErreurDefaut,
  estResolu,
  fichesActuelles,
  photosDuDefaut,
  rectifierComptage,
  validerCorrection,
  type EvenementDefaut,
  type InfoTableau,
} from './journal';
import { ErreurComptage } from './comptage';

const complet: InfoTableau = { realisation: 'complet', realisePar: 'TB-01' };
const separe: InfoTableau = { realisation: 'separe', realisePar: 'TB-01', porte: 'TB-02' };
let n = 0;
const ctx = () => {
  n++;
  const le = new Date(Date.UTC(2026, 10, 29, 8, 0, n)).toISOString();
  return { id: 'e' + n, le, auteur: 'VF-01' };
};

function code(action: () => unknown): string {
  try {
    action();
  } catch (erreur) {
    if (erreur instanceof ErreurDefaut || erreur instanceof ErreurComptage) return erreur.code;
    throw erreur;
  }
  return 'aucune erreur';
}

function constat(journal: EvenementDefaut[] = [], extra = {}) {
  return constaterDefaut(journal, 'd1', {
    description: 'Repère absent sur X2:14',
    severity: 'Mineur',
    ...extra,
  }, complet, ctx());
}

describe('constat d’un défaut', () => {
  it('crée une fiche ouverte, comptage 1 / 1, attribution en attente', () => {
    const journal = constat();
    expect(journal[0]!.fiche).toMatchObject({
      state: 'Ouvert',
      counting: { affectedQuantity: 1, countedErrors: 1 },
      initialCounting: { affectedQuantity: 1, countedErrors: 1 },
      cause: 'À déterminer',
      employeeId: 'TB-01',
      attributionConfirmed: false,
      category: 'Câblage',
      defectType: 'Autre défaut',
    });
  });

  it('exige une description et une gravité', () => {
    expect(code(() => constat([], { description: ' ' }))).toBe('description-manquante');
    expect(code(() => constat([], { severity: undefined }))).toBe('gravite-manquante');
    expect(code(() => constat([], { severity: 'Grave' }))).toBe('gravite-manquante');
  });

  it('rend toujours bloquant un défaut Critique', () => {
    expect(constat([], { severity: 'Critique', blocking: false })[0]!.fiche.blocking).toBe(true);
    expect(constat([], { severity: 'Majeur' })[0]!.fiche.blocking).toBe(false);
  });

  it('propose catégorie et type selon le point d’origine', () => {
    const materiel = constat([], { pointId: 'atelier-apparatus' })[0]!.fiche;
    expect(materiel).toMatchObject({
      category: 'Composants',
      defectType: 'Discordance entre schéma et tableau',
      pointId: 'atelier-apparatus',
    });
    const sections = constat([], { pointId: 'atelier-sections' })[0]!.fiche;
    expect(sections.defectType).toBe('Section incorrecte');
    expect(code(() => constat([], { defectType: 'Inventé' }))).toBe('type-invalide');
  });

  it('en mode séparé : zone obligatoire, salarié de la zone proposé', () => {
    const sansZone = () => constaterDefaut([], 'd1', {
      description: 'Fil inversé',
      severity: 'Modéré',
    }, separe, ctx());
    expect(code(sansZone)).toBe('zone-manquante');
    const porte = constaterDefaut([], 'd1', {
      description: 'Fil inversé',
      severity: 'Modéré',
      affectedZone: 'door',
    }, separe, ctx());
    expect(porte[0]!.fiche).toMatchObject({
      employeeId: 'TB-02',
      workArea: 'door',
      cause: 'Réalisation',
      attributionConfirmed: false,
    });
    expect(attributionProposee(separe, 'common')).toEqual({
      cause: 'À déterminer',
      employeeId: '',
      workArea: '',
    });
    expect(code(() => constat([], { affectedZone: 'panel' }))).toBe('zone-interdite');
  });
});

describe('correction et validation simple', () => {
  it('le même vérificateur corrige puis valide : Clôturé et résolu', () => {
    let journal = constat([], { photo: 'p-constat' });
    const correctionSaisie = { description: 'Repère posé', photo: 'p-corr' };
    journal = declarerCorrection(journal, 'd1', correctionSaisie, ctx());
    expect(fichesActuelles(journal)[0]!.fiche.state).toBe('À revérifier');
    expect(estResolu(journal, 'd1')).toBe(false);
    const correction = correctionActive(journal, 'd1')!;
    journal = validerCorrection(journal, 'd1', {
      correctionId: correction.id,
      resultat: 'accepted',
      description: 'Correction contrôlée',
    }, ctx());
    const fiche = fichesActuelles(journal)[0]!.fiche;
    expect(fiche).toMatchObject({
      state: 'Clôturé',
      validationMode: 'simple-correction',
      independentControl: 'not-established',
      severity: 'Mineur',
    });
    expect(fiche.verification).toContain('Contrôle indépendant non établi');
    expect(estResolu(journal, 'd1')).toBe(true);
    expect(photosDuDefaut(journal, 'd1')).toEqual([
      { photo: 'p-constat', etape: 'initial' },
      { photo: 'p-corr', etape: 'correction' },
    ]);
  });

  it('refuse une validation sans correction ou visant une correction périmée', () => {
    let journal = constat();
    const sans = () => validerCorrection(journal, 'd1', {
      correctionId: 'aucune',
      resultat: 'accepted',
      description: 'x',
    }, ctx());
    expect(code(sans)).toBe('correction-perimee');
    journal = declarerCorrection(journal, 'd1', { description: 'Première' }, ctx());
    const premiere = correctionActive(journal, 'd1')!.id;
    journal = declarerCorrection(journal, 'd1', { description: 'Seconde' }, ctx());
    const perimee = () => validerCorrection(journal, 'd1', {
      correctionId: premiere,
      resultat: 'accepted',
      description: 'x',
    }, ctx());
    expect(code(perimee)).toBe('correction-perimee');
  });

  it('une nouvelle correction après résolution rouvre la vérification du défaut', () => {
    let journal = constat();
    journal = declarerCorrection(journal, 'd1', { description: 'Corrigé' }, ctx());
    journal = validerCorrection(journal, 'd1', {
      correctionId: correctionActive(journal, 'd1')!.id,
      resultat: 'accepted',
      description: 'OK',
    }, ctx());
    journal = declarerCorrection(journal, 'd1', { description: 'Reprise' }, ctx());
    expect(estResolu(journal, 'd1')).toBe(false);
    expect(fichesActuelles(journal)[0]!.fiche.state).toBe('À revérifier');
  });
});

describe('rectification du comptage', () => {
  it('exige une justification et garde le comptage initial', () => {
    const journal = constat();
    const sans = () => rectifierComptage(journal, 'd1', {
      counting: { affectedQuantity: 10, countedErrors: 10 },
      motif: '',
    }, ctx());
    expect(code(sans)).toBe('motif-comptage');
    const suite = rectifierComptage(journal, 'd1', {
      counting: { affectedQuantity: 10, countedErrors: 1 },
      motif: 'Même erreur d’impression sur dix étiquettes',
    }, ctx());
    const fiche = fichesActuelles(suite)[0]!.fiche;
    expect(fiche.counting).toMatchObject({ affectedQuantity: 10, countedErrors: 1 });
    expect(fiche.initialCounting).toMatchObject({ affectedQuantity: 1, countedErrors: 1 });
    expect(suite).toHaveLength(2);
    expect(code(() => rectifierComptage(suite, 'inconnu', {
      counting: { affectedQuantity: 1, countedErrors: 1 },
      motif: 'x',
    }, ctx()))).toBe('defaut-inconnu');
  });
});
