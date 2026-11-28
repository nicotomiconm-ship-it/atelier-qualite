// Échanges de fichiers avec le navigateur (téléchargement, lecture).

/** Propose le fichier au téléchargement (dossier « Téléchargements »). */
export function telecharger(nom: string, texte: string): void {
  const blob = new Blob([texte], { type: 'application/json' });
  const adresse = URL.createObjectURL(blob);
  const lien = document.createElement('a');
  lien.href = adresse;
  lien.download = nom;
  document.body.append(lien);
  lien.click();
  lien.remove();
  // Laisse le temps au navigateur de démarrer le téléchargement.
  setTimeout(() => URL.revokeObjectURL(adresse), 60_000);
}

export function lireTexte(fichier: File): Promise<string> {
  return fichier.text();
}
