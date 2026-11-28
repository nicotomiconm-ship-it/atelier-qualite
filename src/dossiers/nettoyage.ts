// Retire les tableaux fictifs créés par le bouton d'essai de l'étape 1
// (marqués « fictif: true ») et leurs photos fictives.
import type { Stockage } from '../stockage/types';

function photosDe(enregistrement: Record<string, unknown>): string[] {
  const photos = enregistrement.photos;
  return Array.isArray(photos) ? photos.filter((p): p is string => typeof p === 'string') : [];
}

/** Rend le nombre de tableaux fictifs retirés. */
export async function retirerDonneesEssai(stockage: Stockage): Promise<number> {
  const enregistrements = await stockage.lireTout('dossiers');
  const fictifs = enregistrements.filter(e => e.fictif === true);
  for (const fictif of fictifs) {
    for (const photo of photosDe(fictif)) await stockage.supprimerPhoto(photo);
    await stockage.supprimer('dossiers', fictif.id);
  }
  return fictifs.length;
}
