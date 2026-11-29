// Statistiques personnelles (décision P9) : mes vérifications et les défauts
// trouvés. Aucune note de salarié n'est calculée ni affichée ici.
import { statutVerification } from '../bilan/bilan';
import type { StatutDossier } from '../controle/progression';
import { categories, frequencesDefauts, type Frequence } from '../defauts/catalogue';
import { totauxDefauts, type Totaux } from '../defauts/comptage';
import { fichesActuelles, suiviDefaut } from '../defauts/journal';
import { donneesBilan, type Dossier } from '../dossiers/modele';
import { niveauxGravite } from '../notation/notation';

export interface Repartition {
  libelle: string;
  fiches: number;
  erreurs: number;
}

export interface Statistiques {
  tableaux: number;
  parStatut: Record<StatutDossier, number>;
  totaux: Totaux;
  resolus: number;
  parGravite: Repartition[];
  parCategorie: Repartition[];
  parType: Frequence[];
}

export function calculerStatistiques(dossiers: readonly Dossier[]): Statistiques {
  const parStatut: Record<StatutDossier, number> = {
    todo: 0,
    progress: 0,
    ready: 0,
    done: 0,
    reserve: 0,
  };
  for (const dossier of dossiers) parStatut[statutVerification(donneesBilan(dossier))]++;

  const fiches = dossiers.flatMap(dossier =>
    fichesActuelles(dossier.defauts).map(dernier => ({
      fiche: dernier.fiche,
      resolu: suiviDefaut(dossier.defauts, dernier.defautId) === 'resolu',
    })),
  );
  const repartir = (cles: readonly string[], cle: (f: (typeof fiches)[number]) => string) =>
    cles.map(libelle => {
      const choisies = fiches.filter(f => cle(f) === libelle);
      return {
        libelle,
        fiches: choisies.length,
        erreurs: totauxDefauts(choisies.map(f => f.fiche)).technicalErrors,
      };
    });

  return {
    tableaux: dossiers.length,
    parStatut,
    totaux: totauxDefauts(fiches.map(f => f.fiche)),
    resolus: fiches.filter(f => f.resolu).length,
    parGravite: repartir(niveauxGravite, f => f.fiche.severity),
    parCategorie: repartir(categories, f => f.fiche.category),
    parType: frequencesDefauts(fiches.map(f => f.fiche)),
  };
}
