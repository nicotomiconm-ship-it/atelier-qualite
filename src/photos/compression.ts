// Compression des photos sur l'appareil : JPEG, côté maximal 2 400 px,
// 500 Kio au plus (512 000 octets, comme l'ancienne version).

export const COTE_MAXIMAL = 2400;
export const TAILLE_MAXIMALE = 512_000;
/** En dessous, la photo devient difficile à lire : on refuse plutôt. */
export const COTE_MINIMAL = 800;
/** Qualités JPEG essayées dans l'ordre, de la meilleure à la plus compacte. */
export const QUALITES = [0.85, 0.75, 0.65, 0.55, 0.45] as const;
const REDUCTION = 0.8;

export interface PhotoPreparee {
  type: 'image/jpeg';
  octets: ArrayBuffer;
  largeur: number;
  hauteur: number;
}

export class ErreurPhoto extends Error {
  constructor(public readonly code: 'illisible' | 'trop-lourde') {
    super('Photo refusée : ' + code);
  }
}

/** Dimensions ramenées pour que le plus grand côté ne dépasse pas `cote`. */
export function dimensionsReduites(largeur: number, hauteur: number, cote = COTE_MAXIMAL) {
  const echelle = Math.min(1, cote / Math.max(largeur, hauteur));
  return {
    largeur: Math.max(1, Math.round(largeur * echelle)),
    hauteur: Math.max(1, Math.round(hauteur * echelle)),
  };
}

/** Côtés successifs à essayer : 2 400 px, puis 20 % de moins à chaque fois. */
export function cotesAEssayer(largeur: number, hauteur: number): number[] {
  const depart = Math.min(COTE_MAXIMAL, Math.max(largeur, hauteur));
  const cotes = [depart];
  while (cotes.at(-1)! * REDUCTION >= COTE_MINIMAL) {
    cotes.push(Math.round(cotes.at(-1)! * REDUCTION));
  }
  return cotes;
}

/** Encode une image à une taille et une qualité données (navigateur seulement). */
export type Encodeur = (cote: number, qualite: number) => Promise<Blob>;

/**
 * Cherche la meilleure photo sous 500 Kio : d'abord en baissant la qualité,
 * puis en réduisant la taille. Refuse si même la plus petite reste trop lourde.
 */
export async function compresserAvec(
  largeur: number,
  hauteur: number,
  encoder: Encodeur,
): Promise<PhotoPreparee> {
  for (const cote of cotesAEssayer(largeur, hauteur)) {
    for (const qualite of QUALITES) {
      const blob = await encoder(cote, qualite);
      if (blob.size <= TAILLE_MAXIMALE) {
        const dimensions = dimensionsReduites(largeur, hauteur, cote);
        return { type: 'image/jpeg', octets: await blob.arrayBuffer(), ...dimensions };
      }
    }
  }
  throw new ErreurPhoto('trop-lourde');
}

async function chargerImage(fichier: Blob): Promise<ImageBitmap> {
  try {
    // Respecte l'orientation enregistrée par l'appareil photo.
    return await createImageBitmap(fichier, { imageOrientation: 'from-image' });
  } catch {
    throw new ErreurPhoto('illisible');
  }
}

/** Prépare une photo prise ou choisie sur le téléphone. */
export async function preparerPhoto(fichier: Blob): Promise<PhotoPreparee> {
  const image = await chargerImage(fichier);
  try {
    const encoder: Encodeur = (cote, qualite) => {
      const { largeur, hauteur } = dimensionsReduites(image.width, image.height, cote);
      const toile = document.createElement('canvas');
      toile.width = largeur;
      toile.height = hauteur;
      const dessin = toile.getContext('2d');
      if (!dessin) throw new ErreurPhoto('illisible');
      dessin.fillStyle = '#ffffff';
      dessin.fillRect(0, 0, largeur, hauteur);
      dessin.drawImage(image, 0, 0, largeur, hauteur);
      return new Promise((resoudre, rejeter) => {
        toile.toBlob(
          blob => (blob ? resoudre(blob) : rejeter(new ErreurPhoto('illisible'))),
          'image/jpeg',
          qualite,
        );
      });
    };
    return await compresserAvec(image.width, image.height, encoder);
  } finally {
    image.close();
  }
}
