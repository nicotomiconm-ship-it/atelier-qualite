import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { creerStockageIndexedDB, ouvrirBase } from './indexeddb';

async function nouveauStockage() {
  // Une base neuve et isolée pour chaque test.
  return creerStockageIndexedDB(await ouvrirBase(new IDBFactory()));
}

function photo(id: string, octets: number[]) {
  return { id, type: 'image/jpeg', octets: new Uint8Array(octets).buffer };
}

describe('stockage IndexedDB', () => {
  it('écrit, relit, remplace et supprime un enregistrement', async () => {
    const stockage = await nouveauStockage();
    await stockage.ecrire('dossiers', { id: 'd1', schema: 'ESSAI-001' });
    expect(await stockage.lire('dossiers', 'd1')).toEqual({ id: 'd1', schema: 'ESSAI-001' });

    await stockage.ecrire('dossiers', { id: 'd1', schema: 'ESSAI-002' });
    expect(await stockage.lireTout('dossiers')).toEqual([{ id: 'd1', schema: 'ESSAI-002' }]);

    await stockage.supprimer('dossiers', 'd1');
    expect(await stockage.lire('dossiers', 'd1')).toBeUndefined();
  });

  it('garde les collections séparées', async () => {
    const stockage = await nouveauStockage();
    await stockage.ecrire('dossiers', { id: 'meme-id', type: 'dossier' });
    await stockage.ecrire('reglages', { id: 'meme-id', type: 'reglage' });
    expect(await stockage.lire('dossiers', 'meme-id')).toEqual({ id: 'meme-id', type: 'dossier' });
    expect(await stockage.lire('reglages', 'meme-id')).toEqual({ id: 'meme-id', type: 'reglage' });
  });

  it('conserve les octets exacts des photos', async () => {
    const stockage = await nouveauStockage();
    await stockage.ecrirePhoto(photo('p1', [255, 216, 255, 0, 1, 2]));
    const relue = await stockage.lirePhoto('p1');
    expect([...new Uint8Array(relue!.octets)]).toEqual([255, 216, 255, 0, 1, 2]);
  });

  it('remplace tout le contenu en une fois', async () => {
    const stockage = await nouveauStockage();
    await stockage.ecrire('dossiers', { id: 'ancien' });
    await stockage.ecrirePhoto(photo('ancienne', [1]));
    await stockage.toutRemplacer({
      dossiers: [{ id: 'nouveau' }],
      reglages: [{ id: 'r', valeur: 1 }],
      photos: [photo('nouvelle', [2])],
    });
    const contenu = await stockage.toutLire();
    expect(contenu.dossiers).toEqual([{ id: 'nouveau' }]);
    expect(contenu.reglages).toEqual([{ id: 'r', valeur: 1 }]);
    expect(contenu.photos.map(p => p.id)).toEqual(['nouvelle']);
  });

  it('ne change rien si le remplacement échoue en cours de route', async () => {
    const stockage = await nouveauStockage();
    await stockage.ecrire('dossiers', { id: 'a-garder' });
    // Un enregistrement sans identifiant fait échouer la transaction entière.
    const invalide = { dossiers: [{ id: 'x' }, {} as { id: string }], reglages: [], photos: [] };
    await expect(stockage.toutRemplacer(invalide)).rejects.toBeTruthy();
    expect(await stockage.lireTout('dossiers')).toEqual([{ id: 'a-garder' }]);
  });
});
