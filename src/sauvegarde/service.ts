// Export et import entre le stockage de l'appareil et un fichier.
import { noterSauvegarde, reglagesLocaux } from '../stockage/reglages';
import type { ContenuComplet, Stockage } from '../stockage/types';
import { creerSauvegarde, EXTENSION, lireSauvegarde } from './format';

export interface FichierPret {
  nom: string;
  texte: string;
}

function estLocal(reglage: { id: string }): boolean {
  return reglagesLocaux.includes(reglage.id);
}

/** « 2026-11-28T09:05:00.000Z » devient « 2026-11-28_09-05 ». */
function horodatage(dateIso: string): string {
  return dateIso.slice(0, 16).replace('T', '_').replace(':', '-');
}

export async function exporterSauvegarde(
  stockage: Stockage,
  maintenant: string,
  versionApplication: string,
): Promise<FichierPret> {
  const contenu = await stockage.toutLire();
  const partage = { ...contenu, reglages: contenu.reglages.filter(r => !estLocal(r)) };
  const fichier = await creerSauvegarde(partage, maintenant, versionApplication);
  const nom = 'atelier-qualite_' + horodatage(maintenant) + EXTENSION;
  return { nom, texte: JSON.stringify(fichier) };
}

/** À appeler seulement quand le fichier a bien été proposé à l'utilisateur. */
export async function confirmerExport(stockage: Stockage, maintenant: string) {
  await noterSauvegarde(stockage, maintenant);
}

/** Vérifie le fichier sans rien modifier, et résume son contenu. */
export async function analyserSauvegarde(texte: string) {
  const contenu = await lireSauvegarde(texte);
  return {
    contenu,
    resume: { dossiers: contenu.dossiers.length, photos: contenu.photos.length },
  };
}

/**
 * Remplace les données de l'appareil par celles du fichier vérifié.
 * Les réglages propres à l'appareil (langue, date de sauvegarde) sont gardés.
 */
export async function remplacerParSauvegarde(
  stockage: Stockage,
  contenu: ContenuComplet,
): Promise<void> {
  const actuel = await stockage.toutLire();
  const reglages = [
    ...contenu.reglages.filter(r => !estLocal(r)),
    ...actuel.reglages.filter(estLocal),
  ];
  await stockage.toutRemplacer({ ...contenu, reglages });
}
