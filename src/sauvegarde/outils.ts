// Petits outils pour la sauvegarde : JSON canonique, SHA-256, base64.

/**
 * Écrit une valeur JSON toujours de la même façon (clés triées), pour que
 * la même donnée donne toujours la même empreinte.
 */
export function jsonCanonique(valeur: unknown): string {
  if (Array.isArray(valeur)) {
    return '[' + valeur.map(jsonCanonique).join(',') + ']';
  }
  if (valeur !== null && typeof valeur === 'object') {
    const paires = Object.entries(valeur)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([cle, v]) => JSON.stringify(cle) + ':' + jsonCanonique(v));
    return '{' + paires.join(',') + '}';
  }
  if (typeof valeur === 'number' && !Number.isFinite(valeur)) {
    throw new Error('Nombre non enregistrable dans une sauvegarde.');
  }
  return JSON.stringify(valeur) ?? 'null';
}

/** Empreinte SHA-256 en hexadécimal (64 caractères). */
export async function sha256Hex(donnees: string | ArrayBuffer): Promise<string> {
  const octets = typeof donnees === 'string' ? new TextEncoder().encode(donnees) : donnees;
  const empreinte = await crypto.subtle.digest('SHA-256', octets);
  return [...new Uint8Array(empreinte)]
    .map(octet => octet.toString(16).padStart(2, '0'))
    .join('');
}

const TAILLE_TRANCHE = 0x8000;

export function versBase64(octets: ArrayBuffer): string {
  const tableau = new Uint8Array(octets);
  let binaire = '';
  // Par tranches, pour ne pas dépasser la limite d'arguments du navigateur.
  for (let debut = 0; debut < tableau.length; debut += TAILLE_TRANCHE) {
    const tranche = tableau.subarray(debut, debut + TAILLE_TRANCHE);
    binaire += String.fromCharCode(...tranche);
  }
  return btoa(binaire);
}

export function depuisBase64(texte: string): ArrayBuffer {
  const binaire = atob(texte);
  const tableau = new Uint8Array(binaire.length);
  for (let i = 0; i < binaire.length; i++) tableau[i] = binaire.charCodeAt(i);
  return tableau.buffer;
}
