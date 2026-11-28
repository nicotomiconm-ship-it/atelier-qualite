// Catalogue des défauts, repris tel quel de lib/defect-catalog.ts.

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
