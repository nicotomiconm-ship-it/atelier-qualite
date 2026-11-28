// L'export emporte les tableaux, leurs défauts et leurs photos ;
// l'import sur un autre appareil les restitue à l'identique.
import { IDBFactory } from 'fake-indexeddb';
import { expect, it } from 'vitest';
import { creerNouveauDossier, enregistrerConstat, enregistrerCorrection } from '../dossiers/depot';
import { lireDossier } from '../dossiers/depot';
import { photosDuDefaut } from '../defauts/journal';
import { creerStockageIndexedDB, ouvrirBase } from '../stockage/indexeddb';
import { analyserSauvegarde, exporterSauvegarde, remplacerParSauvegarde } from './service';

async function nouveauStockage() {
  return creerStockageIndexedDB(await ouvrirBase(new IDBFactory()));
}

function photoFictive(premierOctet: number) {
  const octets = new Uint8Array(2000).map((_, i) => (i === 0 ? premierOctet : i % 251));
  return { type: 'image/jpeg' as const, octets: octets.buffer, largeur: 40, hauteur: 30 };
}

it('exporte puis importe un tableau avec ses défauts et leurs photos', async () => {
  const telephone = await nouveauStockage();
  await creerNouveauDossier(telephone, {
    projet: 'PROJET-FICTIF',
    installation: 'Station fictive 1',
    schema: 'ES26-001A',
    realisation: 'complet',
    realisePar: 'TB-01',
    porte: '',
    verificateur: 'VF-01',
  }, { id: 'd1', le: '2026-11-29T08:00:00.000Z' });
  let dossier = await enregistrerConstat(telephone, 'd1', {
    description: 'Embout absent sur X1:4',
    severity: 'Mineur',
    pointId: 'atelier-tightening',
  }, photoFictive(1));
  const defautId = dossier.defauts[0]!.defautId;
  dossier = await enregistrerCorrection(telephone, 'd1', defautId, 'Embout posé', photoFictive(2));

  const { texte } = await exporterSauvegarde(telephone, '2026-11-29T09:00:00.000Z', '0.1.0');
  const pc = await nouveauStockage();
  const analyse = await analyserSauvegarde(texte);
  expect(analyse.resume).toEqual({ dossiers: 1, photos: 2 });
  await remplacerParSauvegarde(pc, analyse.contenu);

  const importe = await lireDossier(pc, 'd1');
  expect(importe).toEqual(dossier);
  const photos = photosDuDefaut(importe!.defauts, defautId);
  expect(photos.map(p => p.etape)).toEqual(['initial', 'correction']);
  for (const [index, { photo }] of photos.entries()) {
    const relue = await pc.lirePhoto(photo);
    const originale = await telephone.lirePhoto(photo);
    expect(new Uint8Array(relue!.octets)).toEqual(new Uint8Array(originale!.octets));
    expect(new Uint8Array(relue!.octets)[0]).toBe(index + 1);
  }
});
