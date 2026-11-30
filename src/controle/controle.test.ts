// Tests repris des attentes de l'ancienne version (inspection-results,
// atelier-step-badge, verification-finalisation) et adaptés au parcours atelier.
import { describe, expect, it } from 'vitest';
import { etapesAtelier, type IdPoint } from './programme';
import { badgeDeLEtape, badgeEtape, compterControles, statutDossier } from './progression';
import { texteProgression } from './progression';
import {
  ajouterResultat,
  dernierResultat,
  ErreurResultat,
  type EvenementResultat,
  type SaisieResultat,
} from './resultats';

let compteur = 0;
function contexte() {
  compteur++;
  return { id: 'r' + compteur, le: '2026-11-29T08:00:00.000Z', auteur: 'VF-01' };
}

function ajouter(journal: EvenementResultat[], point: IdPoint, saisie: SaisieResultat) {
  return ajouterResultat(journal, point, saisie, contexte());
}

function codeErreur(action: () => unknown): string {
  try {
    action();
  } catch (erreur) {
    if (erreur instanceof ErreurResultat) return erreur.code;
    throw erreur;
  }
  return 'aucune erreur';
}

describe('résultats de contrôle', () => {
  it('enregistre un premier résultat sans motif', () => {
    const journal = ajouter([], 'atelier-tightening', { resultat: 'conforming' });
    expect(journal).toHaveLength(1);
    expect(journal[0]).toMatchObject({
      action: 'initial',
      resultat: 'conforming',
      auteur: 'VF-01',
    });
  });

  it('une correction conserve la saisie initiale et exige un motif', () => {
    const initial = ajouter([], 'atelier-tightening', { resultat: 'conforming' });
    const sansMotif = () => ajouter(initial, 'atelier-tightening', { resultat: 'unverified' });
    expect(codeErreur(sansMotif)).toBe('motif-correction');
    const corrige = ajouter(initial, 'atelier-tightening', {
      resultat: 'unverified',
      motifCorrection: 'Borne inaccessible',
    });
    expect(corrige).toHaveLength(2);
    expect(corrige[0]).toEqual(initial[0]);
    expect(corrige[1]).toMatchObject({ action: 'correction', precedent: initial[0]!.id });
    expect(initial).toHaveLength(1);
  });

  it('Non applicable : justification obligatoire et non vide', () => {
    const vide = () => ajouter([], 'atelier-sections', {
      resultat: 'not-applicable',
      justification: '   ',
    });
    expect(codeErreur(vide)).toBe('justification-non-applicable');
    const journal = ajouter([], 'atelier-sections', {
      resultat: 'not-applicable',
      justification: 'Pas de câblage de puissance',
    });
    expect(journal[0]!.justification).toBe('Pas de câblage de puissance');
  });

  it('Matériel non vérifié exige un motif', () => {
    const sansMotif = () => ajouter([], 'atelier-apparatus', { resultat: 'unverified' });
    expect(codeErreur(sansMotif)).toBe('motif-materiel');
    expect(ajouter([], 'atelier-apparatus', {
      resultat: 'unverified',
      justification: 'Nomenclature absente',
    })).toHaveLength(1);
  });

  it('Continuité non vérifiée exige le repère et la raison', () => {
    const sansMotif = () => ajouter([], 'atelier-continuity', { resultat: 'unverified' });
    expect(codeErreur(sansMotif)).toBe('motif-continuite');
    const journal = ajouter([], 'atelier-continuity', {
      resultat: 'unverified',
      justification: 'Liaison X4:3 inaccessible',
    });
    expect(journal[0]!.justification).toBe('Liaison X4:3 inaccessible');
  });

  it('Serrage et Sections non vérifiés n’exigent pas de motif', () => {
    expect(ajouter([], 'atelier-tightening', { resultat: 'unverified' })).toHaveLength(1);
    expect(ajouter([], 'atelier-sections', { resultat: 'unverified' })).toHaveLength(1);
  });

  it('refuse un point inconnu, un identifiant réutilisé et un texte trop long', () => {
    const inconnu = () => ajouter([], 'autre' as IdPoint, { resultat: 'conforming' });
    expect(codeErreur(inconnu)).toBe('point-inconnu');
    const journal = ajouterResultat([], 'atelier-tightening', { resultat: 'conforming' }, {
      id: 'meme', le: '2026-11-29T08:00:00.000Z', auteur: 'VF-01',
    });
    const doublon = () => ajouterResultat(journal, 'atelier-sections', { resultat: 'conforming' }, {
      id: 'meme', le: '2026-11-29T08:00:00.000Z', auteur: 'VF-01',
    });
    expect(codeErreur(doublon)).toBe('identifiant-deja-utilise');
    const long = () => ajouter([], 'atelier-tightening', {
      resultat: 'conforming',
      commentaire: 'x'.repeat(4001),
    });
    expect(codeErreur(long)).toBe('texte-trop-long');
  });

  it('le dernier résultat est celui de la dernière correction', () => {
    let journal = ajouter([], 'atelier-tightening', { resultat: 'conforming' });
    journal = ajouter(journal, 'atelier-sections', { resultat: 'conforming' });
    journal = ajouter(journal, 'atelier-tightening', {
      resultat: 'nonconforming',
      motifCorrection: 'Écart vu en second passage',
    });
    expect(dernierResultat(journal, 'atelier-tightening')?.resultat).toBe('nonconforming');
    expect(dernierResultat(journal, 'atelier-continuity')).toBeUndefined();
  });
});

describe('avancement', () => {
  it('« Non vérifié » compte comme renseigné et reste compté à part', () => {
    let journal = ajouter([], 'atelier-tightening', { resultat: 'unverified' });
    journal = ajouter(journal, 'atelier-sections', { resultat: 'conforming' });
    expect(compterControles(journal)).toEqual({
      total: 4,
      renseignes: 2,
      aFaire: 2,
      nonVerifies: 1,
    });
  });

  it('dit « 0 sur 4 contrôles faits », en français et en roumain', () => {
    const un = ajouter([], 'atelier-tightening', { resultat: 'conforming' });
    expect(texteProgression(compterControles([]), 'fr')).toBe('0 sur 4 contrôles faits');
    expect(texteProgression(compterControles(un), 'fr')).toBe('1 sur 4 contrôles faits');
    expect(texteProgression(compterControles(un), 'ro')).toBe('1 din 4 verificări efectuate');
  });
});

describe('badges d’étape', () => {
  it('suit l’ordre de priorité de l’ancienne version', () => {
    expect(badgeEtape(['conforming', 'nonconforming']).ton).toBe('nonconforming');
    expect(badgeEtape(['nonconforming', undefined]).ton).toBe('nonconforming');
    expect(badgeEtape(['conforming', undefined]).ton).toBe('todo');
    expect(badgeEtape(['unverified', 'conforming']).ton).toBe('unverified');
    expect(badgeEtape(['not-applicable', 'not-applicable']).ton).toBe('not-applicable');
    expect(badgeEtape(['conforming']).libelle).toBe('Conforme');
    expect(badgeEtape([undefined]).libelle).toBe('À faire');
  });

  it('résume « 1 conforme · 1 non applicable » pour l’étape à deux points', () => {
    const badge = badgeEtape(['conforming', 'not-applicable']);
    expect(badge).toEqual({ ton: 'conforming', libelle: '1 conforme · 1 non applicable' });
  });

  it('lit les résultats des points de l’étape', () => {
    const serrage = etapesAtelier[1]!;
    const journal = ajouter([], 'atelier-tightening', { resultat: 'conforming' });
    expect(badgeDeLEtape(serrage, journal).ton).toBe('todo');
  });
});

describe('statut dans « Mes vérifications »', () => {
  it('passe de À faire à En cours puis Prêt à terminer', () => {
    expect(statutDossier([])).toBe('todo');
    let journal = ajouter([], 'atelier-apparatus', { resultat: 'conforming' });
    expect(statutDossier(journal)).toBe('progress');
    journal = ajouter(journal, 'atelier-tightening', { resultat: 'conforming' });
    journal = ajouter(journal, 'atelier-sections', { resultat: 'conforming' });
    journal = ajouter(journal, 'atelier-continuity', {
      resultat: 'unverified',
      justification: 'Liaison X4:3 inaccessible',
    });
    expect(statutDossier(journal)).toBe('ready');
  });
});
