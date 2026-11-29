// Fichier reçu par « Partager » d'Android, rangé par public/partage-cible.js.
// Les noms ci-dessous doivent rester identiques à ceux de ce script.

export const CACHE_PARTAGE = 'aq-partage-recu';
export const CLE_FICHIER = 'sauvegarde-recue';

/** Ce dont on a besoin du cache du navigateur (remplaçable dans les tests). */
export type CachesNavigateur = Pick<CacheStorage, 'open' | 'delete'>;

function cachesDisponibles(): CachesNavigateur | undefined {
  return typeof caches === 'undefined' ? undefined : caches;
}

/**
 * Rend le fichier reçu par partage, s'il y en a un, et le retire aussitôt :
 * il ne sera proposé qu'une fois. Ne rend rien s'il n'y en a pas.
 */
export async function recupererFichierRecu(
  adresse: string,
  cachesNavigateur = cachesDisponibles(),
): Promise<File | undefined> {
  if (!cachesNavigateur) return undefined;
  const cache = await cachesNavigateur.open(CACHE_PARTAGE);
  const reponse = await cache.match(adresse);
  if (!reponse) return undefined;
  const nom = decodeURIComponent(reponse.headers.get('X-Nom-Fichier') ?? 'sauvegarde');
  // Lire le contenu AVANT de vider le cache : sinon le navigateur le perd.
  const fichier = new File([await reponse.blob()], nom);
  await cachesNavigateur.delete(CACHE_PARTAGE);
  return fichier;
}

/** Adresse sous laquelle le fichier est rangé, dans le dossier de l'application. */
export function adresseFichierRecu(origine: string, base: string): string {
  return new URL(base + CLE_FICHIER, origine).href;
}
