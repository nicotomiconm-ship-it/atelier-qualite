// Format du fichier de sauvegarde (voir docs/FORMAT_SAUVEGARDE.md).
import type { ContenuComplet, Enregistrement, PhotoStockee } from '../stockage/types';
import { depuisBase64, jsonCanonique, sha256Hex, versBase64 } from './outils';

export const FORMAT = 'atelier-qualite-sauvegarde';
export const VERSION_FORMAT = 1;
export const EXTENSION = '.aqsauvegarde';

export interface PhotoExportee {
  id: string;
  type: string;
  taille: number;
  sha256: string;
  base64: string;
}

export interface ContenuExporte {
  dossiers: Enregistrement[];
  reglages: Enregistrement[];
  photos: PhotoExportee[];
}

/** La partie protégée par l'empreinte. */
export interface EnTete {
  format: typeof FORMAT;
  version: number;
  creeLe: string;
  application: string;
  contenu: ContenuExporte;
}

export interface FichierSauvegarde extends EnTete {
  integrite: { algorithme: 'SHA-256'; empreinte: string };
}

export type CodeErreurSauvegarde =
  | 'illisible'
  | 'format'
  | 'version'
  | 'structure'
  | 'integrite'
  | 'photo';

export class ErreurSauvegarde extends Error {
  constructor(public readonly code: CodeErreurSauvegarde) {
    super('Sauvegarde refusée : ' + code);
  }
}

async function exporterPhoto(photo: PhotoStockee): Promise<PhotoExportee> {
  return {
    id: photo.id,
    type: photo.type,
    taille: photo.octets.byteLength,
    sha256: await sha256Hex(photo.octets),
    base64: versBase64(photo.octets),
  };
}

export async function creerSauvegarde(
  contenu: ContenuComplet,
  creeLe: string,
  application: string,
): Promise<FichierSauvegarde> {
  const photos = await Promise.all(contenu.photos.map(exporterPhoto));
  const enTete: EnTete = {
    format: FORMAT,
    version: VERSION_FORMAT,
    creeLe,
    application,
    contenu: { dossiers: contenu.dossiers, reglages: contenu.reglages, photos },
  };
  const empreinte = await sha256Hex(jsonCanonique(enTete));
  return { ...enTete, integrite: { algorithme: 'SHA-256', empreinte } };
}

// ---- Lecture et vérification ----

function estObjet(valeur: unknown): valeur is Record<string, unknown> {
  return valeur !== null && typeof valeur === 'object' && !Array.isArray(valeur);
}

function estEnregistrement(valeur: unknown): valeur is Enregistrement {
  return estObjet(valeur) && typeof valeur.id === 'string' && valeur.id.length > 0;
}

function estPhotoExportee(valeur: unknown): valeur is PhotoExportee {
  return (
    estObjet(valeur)
    && typeof valeur.id === 'string'
    && valeur.id.length > 0
    && typeof valeur.type === 'string'
    && Number.isSafeInteger(valeur.taille)
    && typeof valeur.sha256 === 'string'
    && typeof valeur.base64 === 'string'
  );
}

function sansDoublon(liste: { id: string }[]): boolean {
  return new Set(liste.map(element => element.id)).size === liste.length;
}

function verifierContenu(contenu: unknown): ContenuExporte {
  if (!estObjet(contenu)) throw new ErreurSauvegarde('structure');
  const { dossiers, reglages, photos } = contenu;
  const valide =
    Array.isArray(dossiers) && dossiers.every(estEnregistrement) && sansDoublon(dossiers)
    && Array.isArray(reglages) && reglages.every(estEnregistrement) && sansDoublon(reglages)
    && Array.isArray(photos) && photos.every(estPhotoExportee) && sansDoublon(photos);
  if (!valide) throw new ErreurSauvegarde('structure');
  return { dossiers, reglages, photos };
}

function lireJson(texte: string): Record<string, unknown> {
  let valeur: unknown;
  try {
    valeur = JSON.parse(texte);
  } catch {
    throw new ErreurSauvegarde('illisible');
  }
  if (!estObjet(valeur)) throw new ErreurSauvegarde('illisible');
  return valeur;
}

async function importerPhoto(photo: PhotoExportee): Promise<PhotoStockee> {
  let octets: ArrayBuffer;
  try {
    octets = depuisBase64(photo.base64);
  } catch {
    throw new ErreurSauvegarde('photo');
  }
  const conforme =
    octets.byteLength === photo.taille && (await sha256Hex(octets)) === photo.sha256;
  if (!conforme) throw new ErreurSauvegarde('photo');
  return { id: photo.id, type: photo.type, octets };
}

/**
 * Lit un fichier de sauvegarde et vérifie tout avant de rendre son contenu :
 * format, version, structure, empreinte globale, puis chaque photo.
 * Au moindre écart, rien n'est rendu.
 */
export async function lireSauvegarde(texte: string): Promise<ContenuComplet> {
  const fichier = lireJson(texte);
  if (fichier.format !== FORMAT) throw new ErreurSauvegarde('format');
  if (fichier.version !== VERSION_FORMAT) throw new ErreurSauvegarde('version');
  const integrite = fichier.integrite;
  if (
    typeof fichier.creeLe !== 'string'
    || typeof fichier.application !== 'string'
    || !estObjet(integrite)
    || integrite.algorithme !== 'SHA-256'
    || typeof integrite.empreinte !== 'string'
  ) {
    throw new ErreurSauvegarde('structure');
  }
  const contenu = verifierContenu(fichier.contenu);
  const enTete: EnTete = {
    format: FORMAT,
    version: VERSION_FORMAT,
    creeLe: fichier.creeLe,
    application: fichier.application,
    contenu,
  };
  if ((await sha256Hex(jsonCanonique(enTete))) !== integrite.empreinte) {
    throw new ErreurSauvegarde('integrite');
  }
  const photos = await Promise.all(contenu.photos.map(importerPhoto));
  return { dossiers: contenu.dossiers, reglages: contenu.reglages, photos };
}
