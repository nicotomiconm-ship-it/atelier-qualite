import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { creerStockageIndexedDB, ouvrirBase } from '../stockage/indexeddb';
import { lireDerniereSauvegarde, noterSauvegarde } from '../stockage/reglages';
import { enregistrerLangue, lireLangue } from '../stockage/reglages';
import { creerSauvegarde, ErreurSauvegarde, lireSauvegarde } from './format';
import { jsonCanonique, sha256Hex } from './outils';
import { analyserSauvegarde, exporterSauvegarde, remplacerParSauvegarde } from './service';

const MAINTENANT = '2026-11-28T09:05:00.000Z';

async function nouveauStockage() {
  return creerStockageIndexedDB(await ouvrirBase(new IDBFactory()));
}

function contenuFictif() {
  return {
    dossiers: [{ id: 'd1', schema: 'ESSAI-001', installation: 'Tableau fictif' }],
    reglages: [{ id: 'partage', valeur: 'oui' }],
    photos: [{ id: 'p1', type: 'image/jpeg', octets: new Uint8Array([1, 2, 3, 250]).buffer }],
  };
}

/** Modifie le fichier JSON comme le ferait une copie abîmée ou une retouche. */
function retoucher(texte: string, modifier: (fichier: any) => void): string {
  const fichier = JSON.parse(texte);
  modifier(fichier);
  return JSON.stringify(fichier);
}

async function erreurDe(promesse: Promise<unknown>): Promise<string> {
  try {
    await promesse;
  } catch (erreur) {
    if (erreur instanceof ErreurSauvegarde) return erreur.code;
    throw erreur;
  }
  return 'aucune erreur';
}

describe('outils de sauvegarde', () => {
  it('écrit le JSON toujours dans le même ordre', () => {
    expect(jsonCanonique({ b: 1, a: [2, { d: 3, c: 4 }] })).toBe('{"a":[2,{"c":4,"d":3}],"b":1}');
    expect(jsonCanonique({ a: 1, b: undefined })).toBe('{"a":1}');
  });

  it('calcule le SHA-256 de référence', async () => {
    // Valeur publiée pour le texte « abc ».
    expect(await sha256Hex('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });
});

describe('fichier de sauvegarde', () => {
  it('relit exactement ce qui a été exporté, photos comprises', async () => {
    const fichier = await creerSauvegarde(contenuFictif(), MAINTENANT, '0.1.0');
    const relu = await lireSauvegarde(JSON.stringify(fichier));
    expect(relu.dossiers).toEqual(contenuFictif().dossiers);
    expect([...new Uint8Array(relu.photos[0]!.octets)]).toEqual([1, 2, 3, 250]);
  });

  it('refuse un fichier modifié après l’export', async () => {
    const texte = JSON.stringify(await creerSauvegarde(contenuFictif(), MAINTENANT, '0.1.0'));
    const modifie = retoucher(texte, f => (f.contenu.dossiers[0].schema = 'AUTRE'));
    expect(await erreurDe(lireSauvegarde(modifie))).toBe('integrite');
    const date = retoucher(texte, f => (f.creeLe = '2020-01-01T00:00:00.000Z'));
    expect(await erreurDe(lireSauvegarde(date))).toBe('integrite');
  });

  it('refuse une photo abîmée même si l’empreinte globale est recalculée', async () => {
    const fichier = await creerSauvegarde(contenuFictif(), MAINTENANT, '0.1.0');
    fichier.contenu.photos[0]!.base64 = btoa('autre');
    const { integrite: _ancienne, ...enTete } = fichier;
    fichier.integrite.empreinte = await sha256Hex(jsonCanonique(enTete));
    expect(await erreurDe(lireSauvegarde(JSON.stringify(fichier)))).toBe('photo');
  });

  it('refuse les fichiers illisibles, étrangers ou d’une autre version', async () => {
    const texte = JSON.stringify(await creerSauvegarde(contenuFictif(), MAINTENANT, '0.1.0'));
    expect(await erreurDe(lireSauvegarde('pas du json'))).toBe('illisible');
    expect(await erreurDe(lireSauvegarde('[]'))).toBe('illisible');
    expect(await erreurDe(lireSauvegarde(retoucher(texte, f => (f.format = 'x'))))).toBe('format');
    expect(await erreurDe(lireSauvegarde(retoucher(texte, f => (f.version = 2))))).toBe('version');
    const sansId = retoucher(texte, f => delete f.contenu.dossiers[0].id);
    expect(await erreurDe(lireSauvegarde(sansId))).toBe('structure');
    const doublon = retoucher(texte, f => f.contenu.dossiers.push(f.contenu.dossiers[0]));
    expect(await erreurDe(lireSauvegarde(doublon))).toBe('structure');
  });
});

describe('export et import entre deux appareils', () => {
  it('transfère les données et garde les réglages propres à chaque appareil', async () => {
    const source = await nouveauStockage();
    const contenu = contenuFictif();
    await source.toutRemplacer(contenu);
    await enregistrerLangue(source, 'ro');
    await noterSauvegarde(source, '2026-11-01T00:00:00.000Z');

    const { nom, texte } = await exporterSauvegarde(source, MAINTENANT, '0.1.0');
    expect(nom).toBe('atelier-qualite_2026-11-28_09-05.aqsauvegarde');
    expect(texte).not.toContain('derniere-sauvegarde');

    const cible = await nouveauStockage();
    await enregistrerLangue(cible, 'fr');
    await cible.ecrire('dossiers', { id: 'a-remplacer' });
    const analyse = await analyserSauvegarde(texte);
    expect(analyse.resume).toEqual({ dossiers: 1, photos: 1 });
    // Analyser ne modifie rien.
    expect(await cible.lireTout('dossiers')).toEqual([{ id: 'a-remplacer' }]);

    await remplacerParSauvegarde(cible, analyse.contenu);
    expect(await cible.lireTout('dossiers')).toEqual(contenu.dossiers);
    expect(await cible.lire('reglages', 'partage')).toEqual({ id: 'partage', valeur: 'oui' });
    expect(await lireLangue(cible)).toBe('fr');
    expect(await lireDerniereSauvegarde(cible)).toBeUndefined();
  });
});
