// Export CSV : une ligne par fiche de défaut, avec l'identification du tableau.
// Séparateur « ; » et marque UTF-8 : Excel en français ou roumain lit alors bien le fichier.
import type { RapportTableau } from './contenu';

export const SEPARATEUR = ';';
const MARQUE_UTF8 = '\uFEFF';

/**
 * Met une valeur entre guillemets si nécessaire. Un texte qui commence par
 * = + - @ serait lu comme une formule par Excel : on le neutralise.
 */
export function cellule(valeur: string | number | boolean): string {
  let texte = typeof valeur === 'boolean' ? (valeur ? 'oui' : 'non') : String(valeur);
  if (typeof valeur === 'string' && /^[=+\-@\t\r]/.test(texte)) texte = "'" + texte;
  if (/[";\n\r]/.test(texte)) texte = '"' + texte.replace(/"/g, '""') + '"';
  return texte;
}

function ligne(valeurs: (string | number | boolean)[]): string {
  return valeurs.map(cellule).join(SEPARATEUR);
}

export const colonnesCsv = [
  'Projet',
  'Installation',
  'Schéma',
  'Réalisé par',
  'Vérificateur',
  'Statut',
  'N°',
  'Défaut constaté',
  'Contrôle',
  'Catégorie',
  'Type de défaut',
  'Gravité',
  'Bloquant',
  'Suivi',
  'Erreurs comptées',
  'Éléments concernés',
  'Zone concernée',
  'Salarié',
  'Correction réalisée',
  'Date du constat',
] as const;

/** Lignes CSV des défauts d'un ou plusieurs rapports ; `t` traduit les libellés. */
export function csvDefauts(
  rapports: readonly RapportTableau[],
  t: (texte: string) => string,
  date: (iso: string) => string,
): string {
  const lignes = [ligne(colonnesCsv.map(t))];
  for (const r of rapports) {
    for (const d of r.defauts) {
      lignes.push(ligne([
        r.projet, r.installation, r.schema, r.realisateurs, r.verificateur,
        t(r.libelleStatut), d.numero, d.description, d.point ? t(d.point) : '',
        t(d.categorie), t(d.type), t(d.gravite), d.bloquant ? t('oui') : t('non'),
        t(d.suivi), d.erreurs, d.elements, d.zone ? t(d.zone) : '', d.salarie,
        d.correction, date(d.constateLe),
      ]));
    }
  }
  return MARQUE_UTF8 + lignes.join('\r\n') + '\r\n';
}
