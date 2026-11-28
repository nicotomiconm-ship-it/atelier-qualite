// Lecture et écriture des dossiers dans le stockage.
import { ajouterResultat, type SaisieResultat } from '../controle/resultats';
import type { IdPoint } from '../controle/programme';
import type { Stockage } from '../stockage/types';
import {
  creerDossier,
  dossierDuSchema,
  estDossier,
  verifierSaisie,
  type Dossier,
  type SaisieDossier,
} from './modele';
import { ajouterVisuel, type ValeurVisuel } from './visuel';

/** Les dossiers valides, du plus récent au plus ancien. */
export async function listerDossiers(stockage: Stockage): Promise<Dossier[]> {
  const dossiers: Dossier[] = [];
  for (const enregistrement of await stockage.lireTout('dossiers')) {
    if (estDossier(enregistrement)) dossiers.push(enregistrement);
  }
  return dossiers.sort((a, b) => (a.creeLe < b.creeLe ? 1 : a.creeLe > b.creeLe ? -1 : 0));
}

export async function lireDossier(stockage: Stockage, id: string): Promise<Dossier | undefined> {
  const enregistrement = await stockage.lire('dossiers', id);
  return estDossier(enregistrement) ? enregistrement : undefined;
}

export type ResultatCreation =
  | { etat: 'cree'; dossier: Dossier }
  | { etat: 'existant'; dossier: Dossier };

/** Crée un dossier, sauf si son numéro de schéma existe déjà sur l'appareil. */
export async function creerNouveauDossier(
  stockage: Stockage,
  saisie: SaisieDossier,
  contexte: { id: string; le: string },
): Promise<ResultatCreation> {
  const propre = verifierSaisie(saisie);
  const existant = dossierDuSchema(await listerDossiers(stockage), propre.schema);
  if (existant) return { etat: 'existant', dossier: existant };
  const dossier = creerDossier(propre, contexte);
  await stockage.ecrire('dossiers', { ...dossier });
  return { etat: 'cree', dossier };
}

async function modifier(
  stockage: Stockage,
  id: string,
  changer: (dossier: Dossier) => Dossier,
): Promise<Dossier> {
  const actuel = await lireDossier(stockage, id);
  if (!actuel) throw new Error('Dossier introuvable.');
  const suivant = changer(actuel);
  await stockage.ecrire('dossiers', { ...suivant });
  return suivant;
}

export function enregistrerResultat(
  stockage: Stockage,
  id: string,
  point: IdPoint,
  saisie: SaisieResultat,
): Promise<Dossier> {
  return modifier(stockage, id, dossier => ({
    ...dossier,
    resultats: ajouterResultat(dossier.resultats, point, saisie, {
      id: crypto.randomUUID(),
      le: new Date().toISOString(),
      auteur: dossier.verificateur,
    }),
  }));
}

export function enregistrerVisuel(
  stockage: Stockage,
  id: string,
  valeur: ValeurVisuel,
): Promise<Dossier> {
  return modifier(stockage, id, dossier => ({
    ...dossier,
    visuel: ajouterVisuel(dossier.visuel, valeur, {
      id: crypto.randomUUID(),
      le: new Date().toISOString(),
      auteur: dossier.verificateur,
    }),
  }));
}

/** Codes salariés déjà utilisés sur l'appareil, pour les proposer à la saisie. */
export function codesConnus(dossiers: readonly Dossier[]): string[] {
  const codes = dossiers.flatMap(d => [d.realisePar, ...(d.porte ? [d.porte] : [])]);
  return [...new Set(codes)].sort();
}

export function projetsConnus(dossiers: readonly Dossier[]): string[] {
  return [...new Set(dossiers.map(d => d.projet))].sort();
}
