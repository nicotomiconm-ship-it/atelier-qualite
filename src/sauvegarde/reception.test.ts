import { describe, expect, it } from 'vitest';
import {
  adresseFichierRecu,
  CACHE_PARTAGE,
  recupererFichierRecu,
  type CachesNavigateur,
} from './reception';

const ADRESSE = 'https://exemple.test/atelier-qualite/sauvegarde-recue';

/** Imite le cache du navigateur avec un tableau en mémoire. */
function fauxCaches(entrees: Map<string, Response>) {
  const ouverts: string[] = [];
  const supprimes: string[] = [];
  const cache = { match: async (adresse: string) => entrees.get(adresse) };
  const caches: CachesNavigateur = {
    open: async (nom: string) => {
      ouverts.push(nom);
      return cache as unknown as Cache;
    },
    delete: async (nom: string) => {
      supprimes.push(nom);
      entrees.clear();
      return true;
    },
  };
  return { caches, ouverts, supprimes };
}

describe('réception par partage', () => {
  it('construit l’adresse dans le dossier de l’application', () => {
    expect(adresseFichierRecu('https://exemple.test', '/atelier-qualite/')).toBe(ADRESSE);
    expect(adresseFichierRecu('http://localhost:4173', '/'))
      .toBe('http://localhost:4173/sauvegarde-recue');
  });

  it('rend le fichier reçu une seule fois, avec son nom', async () => {
    const reponse = new Response('contenu', {
      headers: { 'X-Nom-Fichier': encodeURIComponent('atelier é.aqsauvegarde') },
    });
    const faux = fauxCaches(new Map([[ADRESSE, reponse]]));

    const fichier = await recupererFichierRecu(ADRESSE, faux.caches);
    expect(fichier?.name).toBe('atelier é.aqsauvegarde');
    expect(await fichier?.text()).toBe('contenu');
    expect(faux.supprimes).toEqual([CACHE_PARTAGE]);

    expect(await recupererFichierRecu(ADRESSE, faux.caches)).toBeUndefined();
  });

  it('ne rend rien sans fichier reçu ni cache disponible', async () => {
    const faux = fauxCaches(new Map());
    expect(await recupererFichierRecu(ADRESSE, faux.caches)).toBeUndefined();
    expect(faux.supprimes).toEqual([]);
    expect(await recupererFichierRecu(ADRESSE, undefined)).toBeUndefined();
  });
});
