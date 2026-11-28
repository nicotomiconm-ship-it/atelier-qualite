// Réglages de l'appareil, rangés dans la collection « reglages ».
import type { Stockage } from './types';

export type Langue = 'fr' | 'ro';

export const ID_LANGUE = 'langue';
export const ID_DERNIERE_SAUVEGARDE = 'derniere-sauvegarde';
export const ID_CODE_VERIFICATEUR = 'code-verificateur';

/** Réglages propres à cet appareil : jamais exportés, conservés à l'import. */
export const reglagesLocaux: readonly string[] = [
  ID_LANGUE,
  ID_DERNIERE_SAUVEGARDE,
  ID_CODE_VERIFICATEUR,
];

/** Dernier code vérificateur saisi sur cet appareil, pour pré-remplir la création. */
export async function lireCodeVerificateur(stockage: Stockage): Promise<string> {
  const reglage = await stockage.lire('reglages', ID_CODE_VERIFICATEUR);
  return typeof reglage?.valeur === 'string' ? reglage.valeur : '';
}

export async function enregistrerCodeVerificateur(stockage: Stockage, code: string) {
  await stockage.ecrire('reglages', { id: ID_CODE_VERIFICATEUR, valeur: code });
}

export async function lireLangue(stockage: Stockage): Promise<Langue | undefined> {
  const reglage = await stockage.lire('reglages', ID_LANGUE);
  const valeur = reglage?.valeur;
  return valeur === 'fr' || valeur === 'ro' ? valeur : undefined;
}

export async function enregistrerLangue(stockage: Stockage, langue: Langue): Promise<void> {
  await stockage.ecrire('reglages', { id: ID_LANGUE, valeur: langue });
}

export async function lireDerniereSauvegarde(stockage: Stockage): Promise<string | undefined> {
  const reglage = await stockage.lire('reglages', ID_DERNIERE_SAUVEGARDE);
  return typeof reglage?.date === 'string' ? reglage.date : undefined;
}

export async function noterSauvegarde(stockage: Stockage, date: string): Promise<void> {
  await stockage.ecrire('reglages', { id: ID_DERNIERE_SAUVEGARDE, date });
}
