import { describe, expect, it } from 'vitest';
import {
  compresserAvec,
  cotesAEssayer,
  dimensionsReduites,
  ErreurPhoto,
  TAILLE_MAXIMALE,
} from './compression';

/** Faux encodeur : la taille dépend du côté et de la qualité. */
function encodeurSimule(octetsParPixelEtQualite: number) {
  const appels: [number, number][] = [];
  const encoder = async (cote: number, qualite: number) => {
    appels.push([cote, qualite]);
    const taille = Math.round(cote * cote * qualite * octetsParPixelEtQualite);
    return new Blob([new Uint8Array(taille)]);
  };
  return { encoder, appels };
}

describe('compression des photos', () => {
  it('ramène le plus grand côté à 2 400 px sans agrandir', () => {
    expect(dimensionsReduites(4000, 3000)).toEqual({ largeur: 2400, hauteur: 1800 });
    expect(dimensionsReduites(3000, 4000)).toEqual({ largeur: 1800, hauteur: 2400 });
    expect(dimensionsReduites(1200, 900)).toEqual({ largeur: 1200, hauteur: 900 });
  });

  it('essaie des côtés de plus en plus petits, jamais sous 800 px', () => {
    expect(cotesAEssayer(4000, 3000)).toEqual([2400, 1920, 1536, 1229, 983]);
    expect(cotesAEssayer(900, 600)).toEqual([900]);
  });

  it('garde la meilleure qualité si elle tient sous 500 Kio', async () => {
    const { encoder, appels } = encodeurSimule(0.05);
    const photo = await compresserAvec(4000, 3000, encoder);
    expect(appels).toEqual([[2400, 0.85]]);
    expect(photo).toMatchObject({ type: 'image/jpeg', largeur: 2400, hauteur: 1800 });
    expect(photo.octets.byteLength).toBeLessThanOrEqual(TAILLE_MAXIMALE);
  });

  it('baisse la qualité, puis la taille, jusqu’à passer sous 500 Kio', async () => {
    const { encoder, appels } = encodeurSimule(0.4);
    const photo = await compresserAvec(4000, 3000, encoder);
    expect(appels.length).toBeGreaterThan(5);
    expect(photo.octets.byteLength).toBeLessThanOrEqual(TAILLE_MAXIMALE);
    expect(photo.largeur).toBeLessThan(2400);
  });

  it('refuse une photo qui reste trop lourde même réduite', async () => {
    const { encoder } = encodeurSimule(50);
    await expect(compresserAvec(4000, 3000, encoder)).rejects.toBeInstanceOf(ErreurPhoto);
  });
});
