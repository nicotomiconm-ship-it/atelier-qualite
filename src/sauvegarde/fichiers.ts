// Échanges de fichiers avec le navigateur (téléchargement, partage, lecture).

/**
 * Type « fichier binaire » : le téléphone enregistre le fichier tel quel,
 * avec son nom et son extension, au lieu d'afficher son contenu à l'écran.
 */
export const TYPE_FICHIER = 'application/octet-stream';

export function creerFichier(nom: string, contenu: string | Uint8Array<ArrayBuffer>): File {
  return new File([contenu], nom, { type: TYPE_FICHIER });
}

/** Propose le fichier au téléchargement (dossier « Téléchargements »). */
export function telecharger(nom: string, contenu: string | Uint8Array<ArrayBuffer>): void {
  const adresse = URL.createObjectURL(creerFichier(nom, contenu));
  const lien = document.createElement('a');
  lien.href = adresse;
  lien.download = nom;
  lien.rel = 'noopener';
  document.body.append(lien);
  lien.click();
  lien.remove();
  // Laisse le temps au navigateur de démarrer le téléchargement.
  setTimeout(() => URL.revokeObjectURL(adresse), 60_000);
}

/** Vrai si l'appareil sait partager ce fichier (feuille de partage du téléphone). */
export function peutPartager(nom: string, texte: string): boolean {
  const fichier = creerFichier(nom, texte);
  return typeof navigator.share === 'function'
    && typeof navigator.canShare === 'function'
    && navigator.canShare({ files: [fichier] });
}

/** Ouvre la feuille de partage ; rend « annule » si l'utilisateur la ferme. */
export async function partager(nom: string, texte: string): Promise<'partage' | 'annule'> {
  try {
    await navigator.share({ files: [creerFichier(nom, texte)], title: nom });
    return 'partage';
  } catch (erreur) {
    // L'utilisateur a fermé la feuille de partage.
    if (erreur instanceof DOMException && erreur.name === 'AbortError') return 'annule';
    throw erreur;
  }
}

export function lireTexte(fichier: File): Promise<string> {
  return fichier.text();
}
