// Données fictives pour essayer la sauvegarde à l'étape 1.
// À retirer à l'étape 2, quand la vraie création de tableau existera.
import type { Stockage } from '../stockage/types';

/** Dessine une petite image JPEG fictive (aucune vraie photo). */
async function photoFictive(numero: number): Promise<ArrayBuffer> {
  const toile = document.createElement('canvas');
  toile.width = 800;
  toile.height = 600;
  const dessin = toile.getContext('2d');
  if (!dessin) throw new Error('Dessin indisponible.');
  dessin.fillStyle = '#e5efdf';
  dessin.fillRect(0, 0, 800, 600);
  dessin.fillStyle = '#2f704d';
  dessin.font = 'bold 64px sans-serif';
  dessin.fillText('PHOTO FICTIVE ' + numero, 60, 320);
  const blob = await new Promise<Blob>((resoudre, rejeter) => {
    toile.toBlob(b => (b ? resoudre(b) : rejeter(new Error('Image impossible.'))), 'image/jpeg');
  });
  return blob.arrayBuffer();
}

export async function ajouterTableauFictif(stockage: Stockage): Promise<void> {
  const existants = await stockage.lireTout('dossiers');
  const numero = existants.length + 1;
  const id = crypto.randomUUID();
  const photoId = crypto.randomUUID();
  const octets = await photoFictive(numero);
  await stockage.ecrirePhoto({ id: photoId, type: 'image/jpeg', octets });
  await stockage.ecrire('dossiers', {
    id,
    fictif: true,
    projet: 'PROJET-ESSAI',
    installation: 'Tableau fictif ' + numero,
    schema: 'ESSAI-' + String(numero).padStart(3, '0'),
    realisePar: 'TB-0' + ((numero % 3) + 1),
    photos: [photoId],
    creeLe: new Date().toISOString(),
  });
}
