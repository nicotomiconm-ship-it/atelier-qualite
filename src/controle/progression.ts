// Avancement, badges d'étape et statut d'un tableau.
// Repris de prototypes/application-sync/control-progress.ts et de
// dossierFacts dans cloud-prototype/server.ts.
import { pluriels } from '../langue/pluriels';
import { traduirePluriel, type Langue } from '../langue/traduire';
import { pointsAtelier, type EtapeAtelier } from './programme';
import { dernierResultat, type EtatResultat, type EvenementResultat } from './resultats';

export interface Avancement {
  total: number;
  /** Points ayant au moins un résultat, « Non vérifié » compris. */
  renseignes: number;
  aFaire: number;
  nonVerifies: number;
}

export function compterControles(journal: readonly EvenementResultat[]): Avancement {
  let aFaire = 0;
  let nonVerifies = 0;
  for (const point of pointsAtelier) {
    const resultat = dernierResultat(journal, point.id);
    if (!resultat) aFaire++;
    else if (resultat.resultat === 'unverified') nonVerifies++;
  }
  const total = pointsAtelier.length;
  return { total, renseignes: total - aFaire, aFaire, nonVerifies };
}

/** Texte de la progression, accordé sur le total : « 0 sur 4 contrôles faits ». */
export function texteProgression(avancement: Avancement, langue: Langue): string {
  return traduirePluriel(langue, avancement.total, pluriels.controlesFaits, {
    faits: avancement.renseignes,
  });
}

export type TonBadge = 'nonconforming' | 'todo' | 'unverified' | 'not-applicable' | 'conforming';

export interface Badge {
  ton: TonBadge;
  /** Texte français du badge. */
  libelle: string;
}

const libelleTon: Record<TonBadge, string> = {
  nonconforming: 'Non conforme',
  todo: 'À faire',
  unverified: 'Non vérifié',
  'not-applicable': 'Non applicable',
  conforming: 'Conforme',
};

/**
 * Badge d'une étape. Priorité : Non conforme, À faire, Non vérifié,
 * Non applicable (si tous), Conforme. Cas particulier d'une étape à deux points :
 * « 1 conforme · 1 non applicable ».
 */
export function badgeEtape(resultats: readonly (EtatResultat | undefined)[]): Badge {
  const ton: TonBadge = resultats.includes('nonconforming')
    ? 'nonconforming'
    : resultats.includes(undefined)
      ? 'todo'
      : resultats.includes('unverified')
        ? 'unverified'
        : resultats.every(r => r === 'not-applicable')
          ? 'not-applicable'
          : 'conforming';
  const mixte = resultats.length === 2
    && resultats.includes('conforming')
    && resultats.includes('not-applicable');
  if (mixte) return { ton, libelle: '1 conforme · 1 non applicable' };
  return { ton, libelle: libelleTon[ton] };
}

export function badgeDeLEtape(
  etape: EtapeAtelier,
  journal: readonly EvenementResultat[],
): Badge {
  return badgeEtape(etape.points.map(point => dernierResultat(journal, point)?.resultat));
}

export type StatutDossier = 'todo' | 'progress' | 'ready' | 'done' | 'reserve';

export const libelleStatut: Record<StatutDossier, string> = {
  todo: 'À faire',
  progress: 'En cours',
  ready: 'Prêt à terminer',
  done: 'Terminé',
  reserve: 'Terminé avec réserves',
};

/**
 * Statut d'un tableau dans « Mes vérifications ».
 * L'appréciation visuelle ne compte pas comme un début de contrôle
 * (comme dans l'ancienne version). Les statuts « Terminé » viendront avec
 * le bilan de fin, à l'étape 3.
 */
export function statutDossier(journal: readonly EvenementResultat[]): StatutDossier {
  const avancement = compterControles(journal);
  if (avancement.total > 0 && avancement.renseignes === avancement.total) return 'ready';
  return journal.length > 0 ? 'progress' : 'todo';
}
