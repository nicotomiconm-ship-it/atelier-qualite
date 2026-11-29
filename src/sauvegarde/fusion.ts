// Partage entre deux appareils : ajouter les tableaux absents, sans jamais
// modifier un tableau déjà présent (choix validé pour l'étape 4).
import { cleSchema, estDossier, nomDossier, type Dossier } from '../dossiers/modele';
import type { ContenuComplet, Stockage } from '../stockage/types';

export type RaisonIgnore = 'meme-tableau' | 'meme-schema';

export interface PlanFusion {
  ajoutes: Dossier[];
  ignores: { nom: string; raison: RaisonIgnore }[];
  /** Photos des tableaux ajoutés, absentes de l'appareil. */
  photos: ContenuComplet['photos'];
}

/** Photos citées par un tableau (constats, corrections, validations). */
export function photosDuDossier(dossier: Dossier): string[] {
  return dossier.defauts.flatMap(e => (e.photo ? [e.photo] : []));
}

/**
 * Prépare la fusion sans rien écrire. Un tableau est ignoré s'il existe déjà
 * sur l'appareil (même identifiant) ou si son numéro de schéma y est déjà
 * utilisé par un autre tableau.
 */
export function planifierFusion(actuel: ContenuComplet, entrant: ContenuComplet): PlanFusion {
  const ids = new Set(actuel.dossiers.map(d => d.id));
  const schemas = new Set<string>();
  for (const present of actuel.dossiers) {
    if (estDossier(present)) schemas.add(cleSchema(present.schema));
  }
  const ajoutes: Dossier[] = [];
  const ignores: PlanFusion['ignores'] = [];
  for (const enregistrement of entrant.dossiers) {
    if (!estDossier(enregistrement)) continue;
    const nom = nomDossier(enregistrement);
    if (ids.has(enregistrement.id)) {
      ignores.push({ nom, raison: 'meme-tableau' });
    } else if (schemas.has(cleSchema(enregistrement.schema))) {
      ignores.push({ nom, raison: 'meme-schema' });
    } else {
      ajoutes.push(enregistrement);
      schemas.add(cleSchema(enregistrement.schema));
    }
  }
  const voulues = new Set(ajoutes.flatMap(photosDuDossier));
  const dejaLa = new Set(actuel.photos.map(p => p.id));
  const photos = entrant.photos.filter(p => voulues.has(p.id) && !dejaLa.has(p.id));
  return { ajoutes, ignores, photos };
}

/** Ajoute les tableaux absents et leurs photos, en une seule opération. */
export async function fusionnerSauvegarde(
  stockage: Stockage,
  entrant: ContenuComplet,
): Promise<PlanFusion> {
  const plan = planifierFusion(await stockage.toutLire(), entrant);
  await stockage.toutAjouter({
    dossiers: plan.ajoutes.map(d => ({ ...d })),
    reglages: [],
    photos: plan.photos,
  });
  return plan;
}
