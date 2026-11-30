// Catalogue des défauts, repris tel quel de lib/defect-catalog.ts.
import type { Gravite } from '../notation/notation';

export const categories = ['Câblage', 'Repérage', 'Assemblage', 'Composants'] as const;
export type Categorie = (typeof categories)[number];

export const typesDefaut = [
  'Fil absent',
  'Mauvais raccordement',
  'Mauvaise borne',
  'Contact NO/NC incorrect',
  'Mauvais repère',
  'Absence de repère',
  'Section incorrecte',
  'Mauvais sertissage',
  'Embout absent',
  'Conducteur endommagé',
  'Mauvaise polarité',
  'Référence composant incorrecte',
  'Protection incorrecte',
  'Liaison PE manquante',
  'Liaison équipotentielle non conforme',
  'Blindage non conforme',
  'Fixation incorrecte',
  'Mauvaise implantation',
  'Accessoire manquant',
  'Défaut mécanique',
  'Étiquette incorrecte',
  'Discordance entre schéma et tableau',
  'Défaut documentaire',
  'Autre défaut',
] as const;
export type TypeDefaut = (typeof typesDefaut)[number];

/**
 * Gravité conseillée par type de défaut : ÉBAUCHE à faire valider (voir
 * docs/GRAVITE_PAR_TYPE.md). Affichée en texte seulement, jamais présélectionnée.
 * null : pas de conseil pour ce type.
 */
export const graviteConseillee: Record<TypeDefaut, Gravite | null> = {
  'Liaison PE manquante': 'Critique',
  'Mauvaise polarité': 'Critique',
  'Protection incorrecte': 'Critique',
  'Fil absent': 'Majeur',
  'Mauvais raccordement': 'Majeur',
  'Mauvaise borne': 'Majeur',
  'Contact NO/NC incorrect': 'Majeur',
  'Section incorrecte': 'Majeur',
  'Conducteur endommagé': 'Majeur',
  'Référence composant incorrecte': 'Majeur',
  'Liaison équipotentielle non conforme': 'Majeur',
  'Discordance entre schéma et tableau': 'Majeur',
  'Mauvais repère': 'Modéré',
  'Mauvais sertissage': 'Modéré',
  'Embout absent': 'Modéré',
  'Blindage non conforme': 'Modéré',
  'Fixation incorrecte': 'Modéré',
  'Mauvaise implantation': 'Modéré',
  'Accessoire manquant': 'Modéré',
  'Défaut mécanique': 'Modéré',
  'Absence de repère': 'Mineur',
  'Étiquette incorrecte': 'Mineur',
  'Défaut documentaire': 'Mineur',
  'Autre défaut': null,
};

/** Conseil pour un type, ou undefined (type inconnu ou sans conseil). */
export function conseilGravite(type: string): Gravite | undefined {
  const connu = (typesDefaut as readonly string[]).includes(type);
  return connu ? (graviteConseillee[type as TypeDefaut] ?? undefined) : undefined;
}

/** Un exemple par niveau, affiché sous « Aide » (ébauche à faire valider). */
export const exemplesGravite: Record<Gravite, string> = {
  Critique: 'Risque pour les personnes ou le matériel à la mise sous tension.',
  Majeur: 'Le tableau ne fonctionne pas ou fonctionne mal.',
  Modéré: 'Ça fonctionne, mais il faut reprendre le travail.',
  Mineur: 'Repérage, étiquette, rangement, documentation.',
};

export const NON_CLASSE = 'Non classé (historique)';

export interface Frequence {
  libelle: string;
  nombre: number;
  pourcentage: number;
}

/** Fréquence de chaque type de défaut, du plus fréquent au moins fréquent. */
export function frequencesDefauts(defauts: readonly { defectType?: unknown }[]): Frequence[] {
  const comptes = new Map<string, number>();
  for (const defaut of defauts) {
    const connu = (typesDefaut as readonly unknown[]).includes(defaut.defectType);
    const libelle = connu ? String(defaut.defectType) : NON_CLASSE;
    comptes.set(libelle, (comptes.get(libelle) ?? 0) + 1);
  }
  return [...comptes]
    .map(([libelle, nombre]) => ({
      libelle,
      nombre,
      pourcentage: defauts.length ? (nombre / defauts.length) * 100 : 0,
    }))
    .sort((a, b) => b.nombre - a.nombre || a.libelle.localeCompare(b.libelle, 'fr'));
}
