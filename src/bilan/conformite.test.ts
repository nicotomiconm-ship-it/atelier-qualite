// Remise en conformité et délai moyen de correction (plan, étape 4.2). Données fictives.
import { describe, expect, it } from 'vitest';
import {
  constaterDefaut,
  correctionActive,
  declarerCorrection,
  validerCorrection,
  type EvenementDefaut,
  type InfoTableau,
} from '../defauts/journal';
import {
  decomposerDelai,
  defautsDuPointResolus,
  delaiCorrection,
  remiseEnConformite,
} from './conformite';
import { lignesArrivee, lignesProfil, texteDelai } from './lignes-qualite';
import { premierControle } from '../notation/premier-controle';

const tableau: InfoTableau = { realisation: 'complet', realisePar: 'TB-01' };
const HEURE = 3_600_000;
const DEPART = Date.UTC(2026, 10, 30, 8, 0);
let n = 0;

/** Contexte daté à « heures » après le départ. */
function a(heures: number) {
  n++;
  return { id: 'e' + n, le: new Date(DEPART + heures * HEURE).toISOString(), auteur: 'VF-01' };
}

function constat(journal: EvenementDefaut[], id: string, heures: number, extra = {}) {
  return constaterDefaut(journal, id, {
    description: 'Défaut fictif ' + id,
    severity: 'Majeur',
    ...extra,
  }, tableau, a(heures));
}

function corriger(journal: EvenementDefaut[], id: string, heures: number) {
  return declarerCorrection(journal, id, { description: 'Refait' }, a(heures));
}

function valider(
  journal: EvenementDefaut[],
  id: string,
  heures: number,
  resultat: 'accepted' | 'rejected' = 'accepted',
) {
  const correctionId = correctionActive(journal, id)!.id;
  return validerCorrection(journal, id, { correctionId, resultat, description: 'Vu' }, a(heures));
}

/** Traduction d'essai : remplace seulement les {valeurs}. */
const t = (texte: string, valeurs?: Record<string, string | number>) =>
  texte.replace(/\{(\w+)\}/g, (_, nom: string) => String(valeurs?.[nom]));

describe('délai de correction', () => {
  it('va du constat à la validation acceptée finale, même après un refus', () => {
    let journal = constat([], 'd1', 0);
    journal = corriger(journal, 'd1', 2);
    journal = valider(journal, 'd1', 3, 'rejected');
    expect(delaiCorrection(journal, 'd1')).toBeUndefined();
    journal = corriger(journal, 'd1', 5);
    journal = valider(journal, 'd1', 6);
    expect(delaiCorrection(journal, 'd1')).toBe(6 * HEURE);
  });

  it('moyenne sur les défauts résolus seulement', () => {
    let journal = constat([], 'd1', 0, { severity: 'Critique' });
    journal = constat(journal, 'd2', 0);
    journal = constat(journal, 'd3', 1, { blocking: true });
    journal = valider(corriger(journal, 'd1', 1), 'd1', 4);
    journal = valider(corriger(journal, 'd2', 9), 'd2', 10);
    expect(remiseEnConformite(journal)).toEqual({
      resolus: 2,
      ouverts: 1,
      bloquantsOuverts: 1,
      delaiMoyen: 7 * HEURE,
    });
    expect(remiseEnConformite([])).toEqual({ resolus: 0, ouverts: 0, bloquantsOuverts: 0 });
  });

  it('s’affiche en heures sous un jour, sinon en jours', () => {
    expect(decomposerDelai(20 * 60_000)).toEqual({ valeur: 0, unite: 'moins-une-heure' });
    expect(decomposerDelai(6 * HEURE)).toEqual({ valeur: 6, unite: 'heures' });
    expect(decomposerDelai(23.8 * HEURE)).toEqual({ valeur: 23, unite: 'heures' });
    expect(decomposerDelai(24 * HEURE)).toEqual({ valeur: 1, unite: 'jours' });
    expect(decomposerDelai(60 * HEURE)).toEqual({ valeur: 2.5, unite: 'jours' });
    expect(texteDelai(t, undefined)).toBe('—');
    expect(texteDelai(t, 6 * HEURE)).toBe('6 h');
    expect(texteDelai(t, 36 * HEURE)).toBe('1,5 jour');
    expect(texteDelai(t, 60 * HEURE)).toBe('2,5 jours');
  });
});

describe('point non conforme corrigé', () => {
  it('seulement si tous les défauts du point sont résolus', () => {
    const point = { pointId: 'atelier-apparatus' as const };
    let journal = constat([], 'd1', 0, point);
    journal = constat(journal, 'd2', 0, point);
    expect(defautsDuPointResolus(journal, 'atelier-apparatus')).toBe(false);
    journal = valider(corriger(journal, 'd1', 1), 'd1', 2);
    expect(defautsDuPointResolus(journal, 'atelier-apparatus')).toBe(false);
    journal = valider(corriger(journal, 'd2', 1), 'd2', 2);
    expect(defautsDuPointResolus(journal, 'atelier-apparatus')).toBe(true);
    expect(defautsDuPointResolus(journal, 'atelier-sections')).toBe(false);
  });
});

describe('lignes du bloc À l’arrivée', () => {
  it('montre toujours les quatre gravités, du plus grave au moins grave, puis le total', () => {
    const journal = constat(constat([], 'd1', 0), 'd2', 1, { severity: 'Mineur' });
    const premier = premierControle(journal, []);
    expect(lignesProfil(premier)).toEqual([
      ['Critique', 0, 0],
      ['Majeur', 1, 1],
      ['Modéré', 0, 0],
      ['Mineur', 1, 1],
      ['Total', 2, 2],
    ]);
    expect(lignesProfil(premierControle([], []))).toHaveLength(5);
  });

  it('ajoute les défauts trouvés après seulement s’il y en a', () => {
    const premier = premierControle(constat([], 'd1', 0, { blocking: true }), []);
    expect(lignesArrivee(premier)).toEqual([
      ['Éléments concernés', 1],
      ['Défauts bloquants', 1],
    ]);
    const apres = lignesArrivee({ ...premier, trouvesApres: 1 });
    expect(apres.at(-1)).toEqual(['Trouvés après le premier contrôle', 1]);
  });
});
