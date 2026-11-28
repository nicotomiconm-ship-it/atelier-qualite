import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { creerStockageIndexedDB, ouvrirBase } from '../stockage/indexeddb';
import { codesConnus, creerNouveauDossier, enregistrerResultat, enregistrerVisuel } from './depot';
import { enregistrerConstat, listerDossiers, lireDossier } from './depot';
import { aUnSuffixeDeRevision, creerDossier, ErreurDossier, verifierSaisie } from './modele';
import type { SaisieDossier } from './modele';
import { retirerDonneesEssai } from './nettoyage';

const LE = '2026-11-29T08:00:00.000Z';

function saisie(changements: Partial<SaisieDossier> = {}): SaisieDossier {
  return {
    projet: 'PROJET-FICTIF',
    installation: 'Station fictive 1',
    schema: 'ES26-001A',
    realisation: 'complet',
    realisePar: 'tb-01',
    porte: '',
    verificateur: ' vf-01 ',
    ...changements,
  };
}

async function nouveauStockage() {
  return creerStockageIndexedDB(await ouvrirBase(new IDBFactory()));
}

function codeErreur(action: () => unknown): string {
  try {
    action();
  } catch (erreur) {
    if (erreur instanceof ErreurDossier) return erreur.code;
    throw erreur;
  }
  return 'aucune erreur';
}

describe('saisie d’un nouveau tableau', () => {
  it('nettoie les champs et met les codes en majuscules', () => {
    const propre = verifierSaisie(saisie({ projet: '  PROJET-FICTIF ' }));
    expect(propre).toMatchObject({
      projet: 'PROJET-FICTIF',
      realisePar: 'TB-01',
      verificateur: 'VF-01',
    });
    expect(propre.porte).toBe('');
  });

  it('refuse un champ obligatoire vide', () => {
    expect(codeErreur(() => verifierSaisie(saisie({ installation: '  ' })))).toBe('champ-manquant');
    expect(codeErreur(() => verifierSaisie(saisie({ realisePar: '' })))).toBe('champ-manquant');
    const sansPorte = saisie({ realisation: 'separe', porte: '' });
    expect(codeErreur(() => verifierSaisie(sansPorte))).toBe('champ-manquant');
  });

  it('refuse un numéro de schéma avec un suffixe de révision', () => {
    for (const schema of ['CE26-079A rev B', 'CE26-079A_rév.2', 'CE26-079A (révision C)']) {
      expect(aUnSuffixeDeRevision(schema)).toBe(true);
    }
    for (const schema of ['CE26-079A', 'CE26-079D', 'REVERSE-12']) {
      expect(aUnSuffixeDeRevision(schema)).toBe(false);
    }
    const avecRevision = saisie({ schema: 'ES26-001A rev 2' });
    expect(codeErreur(() => verifierSaisie(avecRevision))).toBe('suffixe-revision');
  });

  it('exige deux salariés distincts en mode panneau et porte séparés', () => {
    const identiques = saisie({ realisation: 'separe', realisePar: 'tb-01', porte: 'TB-01 ' });
    expect(codeErreur(() => verifierSaisie(identiques))).toBe('salaries-identiques');
    const separe = verifierSaisie(saisie({ realisation: 'separe', porte: 'tb-02' }));
    expect(separe.porte).toBe('TB-02');
  });
});

describe('dossiers enregistrés', () => {
  it('crée un dossier vide prêt pour le parcours', async () => {
    const stockage = await nouveauStockage();
    const resultat = await creerNouveauDossier(stockage, saisie(), { id: 'd1', le: LE });
    expect(resultat.etat).toBe('cree');
    const relu = await lireDossier(stockage, 'd1');
    expect(relu).toMatchObject({ schema: 'ES26-001A', resultats: [], visuel: [] });
    expect(relu?.porte).toBeUndefined();
  });

  it('propose de reprendre un dossier au même numéro de schéma', async () => {
    const stockage = await nouveauStockage();
    await creerNouveauDossier(stockage, saisie(), { id: 'd1', le: LE });
    const doublon = await creerNouveauDossier(stockage, saisie({ schema: ' es26-001a ' }), {
      id: 'd2',
      le: LE,
    });
    expect(doublon).toMatchObject({ etat: 'existant', dossier: { id: 'd1' } });
    expect(await listerDossiers(stockage)).toHaveLength(1);
  });

  it('enregistre les résultats et le visuel au nom du vérificateur', async () => {
    const stockage = await nouveauStockage();
    await creerNouveauDossier(stockage, saisie(), { id: 'd1', le: LE });
    await enregistrerVisuel(stockage, 'd1', 'good');
    const dossier = await enregistrerResultat(stockage, 'd1', 'atelier-apparatus', {
      resultat: 'conforming',
    });
    expect(dossier.resultats[0]).toMatchObject({ auteur: 'VF-01', resultat: 'conforming' });
    expect((await lireDossier(stockage, 'd1'))?.visuel[0]).toMatchObject({ valeur: 'good' });
  });

  it('un défaut constaté depuis un point le passe à Non conforme, photo comprise', async () => {
    const stockage = await nouveauStockage();
    await creerNouveauDossier(stockage, saisie(), { id: 'd1', le: LE });
    await enregistrerResultat(stockage, 'd1', 'atelier-sections', { resultat: 'conforming' });
    const photo = {
      type: 'image/jpeg' as const,
      octets: new Uint8Array([255, 216, 1]).buffer,
      largeur: 10,
      hauteur: 10,
    };
    const dossier = await enregistrerConstat(stockage, 'd1', {
      description: 'Section 1,5 mm² au lieu de 2,5 mm²',
      severity: 'Majeur',
      pointId: 'atelier-sections',
    }, photo);
    const fiche = dossier.defauts[0]!;
    expect(fiche.fiche.defectType).toBe('Section incorrecte');
    expect(await stockage.lirePhoto(fiche.photo!)).toBeDefined();
    const resultat = dossier.resultats.at(-1)!;
    expect(resultat).toMatchObject({
      resultat: 'nonconforming',
      defaut: fiche.defautId,
      motifCorrection: 'Constat de défaut associé.',
    });
    // Un second défaut sur le même point n'ajoute pas de résultat.
    const suite = await enregistrerConstat(stockage, 'd1', {
      description: 'Autre section',
      severity: 'Mineur',
      pointId: 'atelier-sections',
    });
    expect(suite.resultats).toHaveLength(2);
    expect(suite.defauts).toHaveLength(2);
  });

  it('complète un dossier de l’étape 2 sans journaux de défauts ni de bilans', async () => {
    const stockage = await nouveauStockage();
    const dossier = creerDossier(saisie(), { id: 'vieux', le: LE });
    const ancien: Record<string, unknown> = { ...dossier };
    delete ancien.defauts;
    delete ancien.bilans;
    await stockage.ecrire('dossiers', ancien as { id: string });
    expect(await lireDossier(stockage, 'vieux')).toMatchObject({ defauts: [], bilans: [] });
  });

  it('liste les codes salariés déjà utilisés sans doublon', async () => {
    const stockage = await nouveauStockage();
    await creerNouveauDossier(stockage, saisie(), { id: 'd1', le: LE });
    const separe = saisie({ schema: 'ES26-002A', realisation: 'separe', porte: 'tb-02' });
    await creerNouveauDossier(stockage, separe, { id: 'd2', le: LE });
    expect(codesConnus(await listerDossiers(stockage))).toEqual(['TB-01', 'TB-02']);
  });

  it('retire les tableaux fictifs de l’étape 1, ignore les inconnus', async () => {
    const stockage = await nouveauStockage();
    await creerNouveauDossier(stockage, saisie(), { id: 'vrai', le: LE });
    await stockage.ecrirePhoto({ id: 'p1', type: 'image/jpeg', octets: new ArrayBuffer(3) });
    await stockage.ecrire('dossiers', { id: 'essai', fictif: true, photos: ['p1'] });
    expect(await retirerDonneesEssai(stockage)).toBe(1);
    expect(await stockage.lirePhoto('p1')).toBeUndefined();
    await stockage.ecrire('dossiers', { id: 'inconnu', autre: 1 });
    expect((await listerDossiers(stockage)).map(d => d.id)).toEqual(['vrai']);
  });
});
