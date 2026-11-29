// Tests du profil de gravité « au premier contrôle » (plan, étape 4.1). Données fictives.
import { describe, expect, it } from 'vitest';
import type { EvenementBilan } from '../bilan/bilan';
import {
  constaterDefaut,
  declarerCorrection,
  rectifierComptage,
  validerCorrection,
  type EvenementDefaut,
  type InfoTableau,
} from '../defauts/journal';
import { premierControle, premiereFin, profilVide } from './premier-controle';

const tableau: InfoTableau = { realisation: 'complet', realisePar: 'TB-01' };

/** Horloge fictive : chaque appel avance d'une minute. */
let minute = 0;
function ctx() {
  minute++;
  const le = new Date(Date.UTC(2026, 10, 29, 8, minute)).toISOString();
  return { id: 'e' + minute, le, auteur: 'VF-01' };
}

function constat(journal: EvenementDefaut[], id: string, severity: string, extra = {}) {
  return constaterDefaut(journal, id, {
    description: 'Défaut fictif ' + id,
    severity,
    ...extra,
  }, tableau, ctx());
}

function compter(journal: EvenementDefaut[], id: string, nombre: number) {
  return rectifierComptage(journal, id, {
    counting: { affectedQuantity: nombre, countedErrors: nombre },
    motif: nombre + ' fils fictifs mal raccordés',
  }, ctx());
}

function bilan(type: 'fin' | 'reprise'): EvenementBilan {
  const { id, le, auteur } = ctx();
  return { id, session: 's1', version: 1, type, le, auteur, motif: type === 'reprise' ? 'x' : '' };
}

/** Correction déclarée puis validée conforme. */
function corrigerEtValider(journal: EvenementDefaut[], id: string) {
  const corrige = declarerCorrection(journal, id, { description: 'Refait' }, ctx());
  const correctionId = corrige.at(-1)!.id;
  return validerCorrection(corrige, id, {
    correctionId,
    resultat: 'accepted',
    description: 'Conforme',
  }, ctx());
}

/** Scénario du plan : un Majeur de 10 erreurs et un Mineur d'une erreur. */
function majeurEtMineur(): EvenementDefaut[] {
  let journal = constat([], 'd1', 'Majeur');
  journal = compter(journal, 'd1', 10);
  return constat(journal, 'd2', 'Mineur');
}

const PROFIL_SCENARIO = {
  ...profilVide(),
  Majeur: { defauts: 1, erreurs: 10 },
  Mineur: { defauts: 1, erreurs: 1 },
};

describe('profil au premier contrôle', () => {
  it('aucun défaut : profil à zéro, provisoire sans bilan, figé après', () => {
    expect(premierControle([], [])).toEqual({
      etat: 'provisoire',
      profil: profilVide(),
      defauts: 0,
      erreurs: 0,
      elements: 0,
      bloquants: 0,
      trouvesApres: 0,
    });
    const fin = bilan('fin');
    expect(premierControle([], [fin])).toMatchObject({ etat: 'fige', finLe: fin.le });
  });

  it('un Majeur de 10 erreurs et un Mineur : profil, totaux et éléments', () => {
    const attendu = { profil: PROFIL_SCENARIO, defauts: 2, erreurs: 11, elements: 11 };
    const journal = majeurEtMineur();
    expect(premierControle(journal, [])).toMatchObject({ etat: 'provisoire', ...attendu });
    expect(premierControle(journal, [bilan('fin')])).toMatchObject({ etat: 'fige', ...attendu });
  });

  it('ne calcule aucune note', () => {
    const resultat = premierControle(majeurEtMineur(), []);
    expect(Object.keys(resultat)).not.toContain('note');
    expect(Object.keys(resultat)).not.toContain('penalite');
  });

  it('un défaut corrigé et validé après le bilan compte toujours', () => {
    const journal = majeurEtMineur();
    const bilans = [bilan('fin')];
    const avant = premierControle(journal, bilans);
    const apres = premierControle(corrigerEtValider(journal, 'd1'), bilans);
    expect(apres).toEqual(avant);
    expect(apres.profil.Majeur).toEqual({ defauts: 1, erreurs: 10 });
  });

  it('un défaut constaté après une reprise ne change pas le profil', () => {
    const journal = majeurEtMineur();
    const bilans = [bilan('fin'), bilan('reprise')];
    const suite = constat(journal, 'd3', 'Critique');
    expect(premierControle(suite, bilans)).toMatchObject({
      profil: PROFIL_SCENARIO,
      defauts: 2,
      bloquants: 0,
      trouvesApres: 1,
    });
  });

  it('un comptage rectifié après le bilan ne change pas le profil', () => {
    const journal = majeurEtMineur();
    const bilans = [bilan('fin')];
    const suite = compter(journal, 'd2', 4);
    expect(premierControle(suite, bilans)).toMatchObject({
      profil: PROFIL_SCENARIO,
      erreurs: 11,
      elements: 11,
    });
    // Sans bilan, le comptage actuel est pris en compte.
    expect(premierControle(suite, [])).toMatchObject({ erreurs: 14, elements: 14 });
  });

  it('avec deux bilans de fin, le premier reste la référence', () => {
    const journal = majeurEtMineur();
    const premier = bilan('fin');
    const reprise = bilan('reprise');
    const suite = constat(journal, 'd3', 'Modéré');
    const second = bilan('fin');
    const resultat = premierControle(suite, [premier, reprise, second]);
    expect(resultat).toMatchObject({ finLe: premier.le, profil: PROFIL_SCENARIO, trouvesApres: 1 });
    // Même si le journal n'est pas dans l'ordre des dates.
    expect(premiereFin([second, reprise, premier])).toBe(premier);
  });

  it('une gravité absente ou inconnue compte comme Majeur', () => {
    const journal = constat([], 'd1', 'Mineur');
    const fiche = journal[0]!.fiche;
    const inconnue = [{ ...journal[0]!, fiche: { ...fiche, severity: 'Grave' } }];
    const absente = [{ ...journal[0]!, fiche: { ...fiche, severity: undefined } }];
    for (const cas of [inconnue, absente]) {
      const resultat = premierControle(cas as unknown as EvenementDefaut[], []);
      expect(resultat.profil.Majeur).toEqual({ defauts: 1, erreurs: 1 });
      expect(resultat.profil.Mineur).toEqual({ defauts: 0, erreurs: 0 });
    }
  });

  it('compte les défauts bloquants (un Critique est toujours bloquant)', () => {
    let journal = constat([], 'd1', 'Modéré', { blocking: true });
    journal = constat(journal, 'd2', 'Critique');
    journal = constat(journal, 'd3', 'Mineur');
    expect(premierControle(journal, [])).toMatchObject({ defauts: 3, bloquants: 2 });
  });
});
