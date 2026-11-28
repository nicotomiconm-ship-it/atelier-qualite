// Bilan de fin de vérification, porté de prototypes/browser-sync/verification.ts.
// Les anciens bilans ne sont jamais réécrits : une reprise crée une version.
import { ID_CONTINUITE, pointsAtelier, trouverPoint, type IdPoint } from '../controle/programme';
import { compterControles, type StatutDossier } from '../controle/progression';
import { dernierResultat, type EvenementResultat } from '../controle/resultats';
import { estResolu, fichesActuelles, type EvenementDefaut } from '../defauts/journal';

export type TypeReserve = 'todo' | 'unverified' | 'nonconforming' | 'defect';

export interface DetailReserve {
  kind: TypeReserve;
  point?: string;
  pointId?: IdPoint;
  text?: string;
}

export interface ResumeBilan {
  reference: string;
  manufacturer?: string;
  verifier: string;
  nonConformities: number;
  technicalDefects: number;
  affectedElements: number;
  resolved: number;
  open: number;
  blockingOpen: number;
  unverifiedPoints: number;
  attributionReservations: number;
  reservations: string;
  observation?: string;
  reservationDetails: DetailReserve[];
  withReservations: boolean;
  endedAt: string;
}

export interface EvenementBilan {
  id: string;
  session: string;
  version: number;
  type: 'fin' | 'reprise';
  le: string;
  auteur: string;
  motif: string;
  travailApres?: string;
  resume?: ResumeBilan;
}

/** Ce que le bilan lit d'un dossier. */
export interface DonneesBilan {
  reference: string;
  realisateurs?: string;
  resultats: readonly EvenementResultat[];
  defauts: readonly EvenementDefaut[];
  bilans: readonly EvenementBilan[];
}

export type CodeErreurBilan =
  | 'deja-termine'
  | 'aucun-travail'
  | 'rien-a-reprendre'
  | 'motif-reprise'
  | 'texte-trop-long'
  | 'journal-plein';

export class ErreurBilan extends Error {
  constructor(public readonly code: CodeErreurBilan) {
    super('Bilan refusé : ' + code);
  }
}

const LIMITE_JOURNAL_BILANS = 1000;

function apres(date: string, reference?: string): boolean {
  return !reference || Date.parse(date) > Date.parse(reference);
}

/** Travail technique : résultats, constats, corrections et validations. */
export function travailTechnique(donnees: DonneesBilan): { le: string }[] {
  const actions = donnees.defauts.filter(e => e.type !== 'comptage');
  return [...donnees.resultats, ...actions];
}

export function etatVerification(donnees: DonneesBilan) {
  const dernier = donnees.bilans.at(-1);
  const fin = donnees.bilans.findLast(b => b.type === 'fin');
  const travail = travailTechnique(donnees).some(e => apres(e.le, fin?.le));
  return {
    dernier,
    termine: dernier?.type === 'fin',
    travail,
    finExistante: travail ? undefined : fin,
  };
}

/**
 * Statut dans « Mes vérifications » (dossierFacts de l'ancienne version) :
 * Terminé ou Terminé avec réserves si un bilan actuel existe ; Prêt à terminer
 * si tous les points sont renseignés et du travail attend un bilan.
 */
export function statutVerification(donnees: DonneesBilan): StatutDossier {
  const actuel = bilanActuel(donnees);
  if (actuel?.resume) return actuel.resume.withReservations ? 'reserve' : 'done';
  const avancement = compterControles(donnees.resultats);
  const etat = etatVerification(donnees);
  const toutRenseigne = avancement.total > 0 && avancement.renseignes === avancement.total;
  if (toutRenseigne && etat.travail && !etat.termine) return 'ready';
  const commence = donnees.resultats.length > 0 || donnees.defauts.length > 0;
  return commence ? 'progress' : 'todo';
}

/** Le bilan affiché : le dernier, s'il n'a été suivi d'aucune modification. */
export function bilanActuel(donnees: DonneesBilan): EvenementBilan | undefined {
  const dernier = donnees.bilans.at(-1);
  if (dernier?.type !== 'fin' || !dernier.resume) return undefined;
  const modifie = [...donnees.resultats, ...donnees.defauts].some(e => apres(e.le, dernier.le));
  return modifie ? undefined : dernier;
}

function infosPoint(pointId?: IdPoint): Pick<DetailReserve, 'point' | 'pointId'> {
  const point = pointId ? trouverPoint(pointId) : undefined;
  return point ? { point: point.titre, pointId: point.id } : {};
}

function detailsDesReserves(donnees: DonneesBilan, ouverts: EvenementDefaut[]): DetailReserve[] {
  const details: DetailReserve[] = [];
  for (const point of pointsAtelier) {
    const resultat = dernierResultat(donnees.resultats, point.id);
    if (!resultat || resultat.resultat === 'unverified') {
      details.push({
        kind: resultat ? 'unverified' : 'todo',
        ...infosPoint(point.id),
        ...(resultat?.justification ? { text: resultat.justification } : {}),
      });
    } else if (resultat.resultat === 'nonconforming') {
      details.push({ kind: 'nonconforming', ...infosPoint(point.id) });
    }
  }
  for (const defaut of ouverts) {
    const point = infosPoint(defaut.fiche.pointId);
    details.push({ kind: 'defect', ...point, text: defaut.fiche.description });
  }
  return details;
}

/** Points sans résultat ou « Non vérifié » (même calcul que l'ancienne version). */
function pointsNonVerifies(resultats: readonly EvenementResultat[]): number {
  return pointsAtelier.filter(p => {
    const resultat = dernierResultat(resultats, p.id);
    return !resultat || resultat.resultat === 'unverified';
  }).length;
}

export function resumeBilan(
  donnees: DonneesBilan,
  verificateur: string,
  le: string,
  reserves: string,
  observation?: string,
): ResumeBilan {
  const fiches = fichesActuelles(donnees.defauts);
  const resolus = fiches.filter(f => estResolu(donnees.defauts, f.defautId));
  const ouverts = fiches.filter(f => !resolus.includes(f));
  const continuite = dernierResultat(donnees.resultats, ID_CONTINUITE);
  const reserveContinuite = continuite?.resultat === 'unverified' ? continuite.justification : '';
  const notes = reserves.trim();
  const details = detailsDesReserves(donnees, ouverts);
  // Attributions non confirmées (ou contestées) : comptées, sans créer de réserve.
  // Dans la V2, la confirmation attend la partie responsable (décision P4).
  const attributions = fiches.filter(f => !f.fiche.attributionConfirmed).length;
  return {
    reference: donnees.reference,
    ...(donnees.realisateurs ? { manufacturer: donnees.realisateurs } : {}),
    verifier: verificateur,
    nonConformities: fiches.length,
    technicalDefects: fiches.reduce((n, f) => n + f.fiche.counting.countedErrors, 0),
    affectedElements: fiches.reduce((n, f) => n + f.fiche.counting.affectedQuantity, 0),
    resolved: resolus.length,
    open: ouverts.length,
    blockingOpen: ouverts.filter(f => f.fiche.blocking).length,
    unverifiedPoints: pointsNonVerifies(donnees.resultats),
    attributionReservations: attributions,
    reservations: [...new Set([reserveContinuite, notes].filter(Boolean))].join('\n'),
    reservationDetails: details,
    withReservations: Boolean(details.length || notes),
    ...(observation !== undefined ? { observation } : {}),
    endedAt: le,
  };
}

function limiter(texte: string | undefined): string {
  const propre = (texte ?? '').trim();
  if (propre.length > 4000) throw new ErreurBilan('texte-trop-long');
  return propre;
}

/** Termine la vérification : exige du travail enregistré depuis le dernier bilan. */
export function terminerVerification(
  donnees: DonneesBilan,
  saisie: { reserves: string; observation?: string },
  contexte: { id: string; le: string; auteur: string },
): EvenementBilan[] {
  const etat = etatVerification(donnees);
  if (donnees.bilans.length >= LIMITE_JOURNAL_BILANS) throw new ErreurBilan('journal-plein');
  if (etat.termine) throw new ErreurBilan('deja-termine');
  if (!etat.travail) throw new ErreurBilan('aucun-travail');
  const reserves = limiter(saisie.reserves);
  const observation = saisie.observation === undefined ? undefined : limiter(saisie.observation);
  const resume = resumeBilan(donnees, contexte.auteur, contexte.le, reserves, observation);
  return [
    ...donnees.bilans,
    {
      id: contexte.id,
      session: etat.dernier?.session ?? contexte.id,
      version: etat.dernier?.version ?? 1,
      type: 'fin',
      le: contexte.le,
      auteur: contexte.auteur,
      motif: reserves,
      resume,
    },
  ];
}

/** Reprend une vérification terminée ; motif obligatoire ; nouvelle version. */
export function reprendreVerification(
  donnees: DonneesBilan,
  motif: string,
  contexte: { id: string; le: string; auteur: string },
): EvenementBilan[] {
  const etat = etatVerification(donnees);
  if (donnees.bilans.length >= LIMITE_JOURNAL_BILANS) throw new ErreurBilan('journal-plein');
  if (!etat.termine || !etat.dernier) throw new ErreurBilan('rien-a-reprendre');
  const raison = limiter(motif);
  if (!raison) throw new ErreurBilan('motif-reprise');
  return [
    ...donnees.bilans,
    {
      id: contexte.id,
      session: contexte.id,
      version: etat.dernier.version + 1,
      type: 'reprise',
      le: contexte.le,
      auteur: contexte.auteur,
      motif: raison,
      travailApres: etat.dernier.le,
    },
  ];
}
