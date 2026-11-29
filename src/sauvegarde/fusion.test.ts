import { IDBFactory } from 'fake-indexeddb';
import { expect, it } from 'vitest';
import { creerNouveauDossier, enregistrerConstat, enregistrerResultat } from '../dossiers/depot';
import { listerDossiers, lireDossier } from '../dossiers/depot';
import type { SaisieDossier } from '../dossiers/modele';
import { enregistrerLangue, lireLangue } from '../stockage/reglages';
import { creerStockageIndexedDB, ouvrirBase } from '../stockage/indexeddb';
import { fusionnerSauvegarde } from './fusion';
import { analyserSauvegarde, exporterSauvegarde } from './service';

async function nouveauStockage() {
  return creerStockageIndexedDB(await ouvrirBase(new IDBFactory()));
}

const saisie = (schema: string, installation: string): SaisieDossier => ({
  projet: 'PROJET-FICTIF',
  installation,
  schema,
  realisation: 'complet',
  realisePar: 'TB-01',
  porte: '',
  verificateur: 'VF-01',
});
const creer = (stockage: Awaited<ReturnType<typeof nouveauStockage>>, schema: string,
  installation: string, id: string, minute: number) =>
  creerNouveauDossier(stockage, saisie(schema, installation), {
    id,
    le: new Date(Date.UTC(2026, 10, 29, 8, minute)).toISOString(),
  });
const photo = { type: 'image/jpeg' as const, octets: new Uint8Array([9, 9, 9]).buffer,
  largeur: 1, hauteur: 1 };

it('ajoute les tableaux absents et leurs photos, sans toucher aux tableaux présents', async () => {
  // Appareil A : deux tableaux, dont un avec une photo.
  const a = await nouveauStockage();
  await creer(a, 'ES26-001A', 'Station A1', 'commun', 0);
  await creer(a, 'ES26-002A', 'Station A2', 'a2', 1);
  await enregistrerConstat(a, 'a2', { description: 'Fil absent', severity: 'Majeur' }, photo);
  await enregistrerLangue(a, 'ro');

  // Appareil B : le même tableau « commun » modifié, et un schéma déjà pris par a2.
  const b = await nouveauStockage();
  await creer(b, 'ES26-001A', 'Station A1', 'commun', 0);
  await enregistrerResultat(b, 'commun', 'atelier-apparatus', { resultat: 'conforming' });
  await creer(b, 'es26-002a', 'Autre station', 'b2', 2);
  await enregistrerLangue(b, 'fr');
  const avant = await lireDossier(b, 'commun');

  const { texte } = await exporterSauvegarde(a, '2026-11-29T09:00:00.000Z', '0.1.0');
  const plan = await fusionnerSauvegarde(b, (await analyserSauvegarde(texte)).contenu);

  expect(plan.ajoutes.map(d => d.id)).toEqual([]);
  expect([...plan.ignores].sort((x, y) => x.nom.localeCompare(y.nom))).toEqual([
    { nom: 'Station A1 · ES26-001A', raison: 'meme-tableau' },
    { nom: 'Station A2 · ES26-002A', raison: 'meme-schema' },
  ]);
  expect(await lireDossier(b, 'commun')).toEqual(avant);
  expect(await lireLangue(b)).toBe('fr');

  // Sur un appareil C vide, tout est ajouté avec la photo.
  const c = await nouveauStockage();
  const planC = await fusionnerSauvegarde(c, (await analyserSauvegarde(texte)).contenu);
  expect(planC.ajoutes.map(d => d.id).sort()).toEqual(['a2', 'commun']);
  expect(planC.photos).toHaveLength(1);
  expect(await listerDossiers(c)).toHaveLength(2);
  const photoId = (await lireDossier(c, 'a2'))!.defauts[0]!.photo!;
  expect(new Uint8Array((await c.lirePhoto(photoId))!.octets)).toEqual(new Uint8Array([9, 9, 9]));
});
