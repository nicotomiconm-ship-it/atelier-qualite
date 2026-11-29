import { useCallback, useEffect, useState } from 'react';
import type { Navigation } from '../application/navigation';
import { bilanActuel, etatVerification } from '../bilan/bilan';
import { SectionBilan } from '../bilan/SectionBilan';
import {
  etapeDuPoint,
  etapesAtelier,
  libelleChoixPoint,
  pointsAtelier,
  trouverPoint,
  type EtapeAtelier,
  type IdPoint,
} from '../controle/programme';
import { badgeDeLEtape, compterControles, texteProgression } from '../controle/progression';
import { dernierResultat, type SaisieResultat } from '../controle/resultats';
import { totauxDefauts } from '../defauts/comptage';
import { FormulaireDefaut } from '../defauts/FormulaireDefaut';
import { fichesActuelles } from '../defauts/journal';
import { SectionDefauts } from '../defauts/SectionDefauts';
import { enregistrerResultat, enregistrerVisuel, lireDossier } from '../dossiers/depot';
import { donneesBilan, nomDossier, type Dossier } from '../dossiers/modele';
import { dernierVisuel, type ValeurVisuel } from '../dossiers/visuel';
import { useLangue } from '../langue/LangueContexte';
import { useStockage } from '../stockage/StockageContexte';
import { AppreciationVisuelle } from './AppreciationVisuelle';
import { CartePoint } from './CartePoint';
import { EnTete } from './EnTete';
import { IconeSuivant } from './icones';

type Vue =
  | { type: 'visuel' }
  | { type: 'point'; id: IdPoint }
  | { type: 'defauts' }
  | { type: 'nouveau-defaut'; pointId?: IdPoint; retour: Vue }
  | { type: 'bilan' };

/** Écran d'ouverture : Visuel si rien n'est fait, le bilan si terminé, sinon le point à faire. */
function vueInitiale(dossier: Dossier): Vue {
  if (etatVerification(donneesBilan(dossier)).termine) return { type: 'bilan' };
  if (dossier.resultats.length === 0 && dossier.visuel.length === 0) return { type: 'visuel' };
  const aFaire = pointsAtelier.find(p => !dernierResultat(dossier.resultats, p.id));
  return aFaire ? { type: 'point', id: aFaire.id } : { type: 'bilan' };
}

/** Écran suivant : point suivant dans l'ordre, puis le bilan. */
function vueSuivante(id: IdPoint): Vue {
  const index = pointsAtelier.findIndex(p => p.id === id);
  const suivant = pointsAtelier[index + 1];
  return suivant ? { type: 'point', id: suivant.id } : { type: 'bilan' };
}

/** En ouvrant une étape : son premier point sans résultat, sinon son premier point. */
function pointDeLEtape(etape: EtapeAtelier, dossier: Dossier): IdPoint {
  const aFaire = etape.points.find(id => !dernierResultat(dossier.resultats, id));
  return aFaire ?? etape.points[0]!;
}

function referenceDossier(dossier: Dossier, t: (texte: string) => string): string {
  const realisation = dossier.realisation === 'separe'
    ? t('Panneau') + ' ' + dossier.realisePar + ' · ' + t('Porte') + ' ' + dossier.porte
    : t('Réalisé par') + ' ' + dossier.realisePar;
  return dossier.projet + ' · ' + realisation;
}

function Tuile(props: {
  libelle: string;
  badge: string;
  ton: string;
  actif: boolean;
  ouvrir: () => void;
}) {
  return (
    <li>
      <button
        type="button"
        className="etape"
        aria-current={props.actif ? 'step' : undefined}
        onClick={props.ouvrir}
      >
        <span>{props.libelle}</span>
        <small data-ton={props.ton}>{props.badge}</small>
      </button>
    </li>
  );
}

export function EcranDossier(props: { id: string; navigation: Navigation }) {
  const { t } = useLangue();
  const stockage = useStockage();
  const [dossier, setDossier] = useState<Dossier | null>();
  const [vue, setVue] = useState<Vue>();

  useEffect(() => {
    void lireDossier(stockage, props.id).then(lu => {
      setDossier(lu ?? null);
      if (lu) setVue(vueInitiale(lu));
    });
  }, [stockage, props.id]);

  const ouvrir = useCallback((suivante: Vue) => {
    setVue(suivante);
    window.scrollTo({ top: 0 });
  }, []);

  const retour = { libelle: t('Mes vérifications'), action: props.navigation.retour };

  if (dossier === undefined || !vue) {
    return <p className="demarrage">{t('Chargement…')}</p>;
  }
  if (dossier === null) {
    return (
      <>
        <EnTete titre={t('Tableau introuvable.')} retour={retour} />
        <main className="contenu" />
      </>
    );
  }

  async function sauverResultat(point: IdPoint, saisie: SaisieResultat) {
    setDossier(await enregistrerResultat(stockage, props.id, point, saisie));
  }

  async function sauverVisuel(valeur: ValeurVisuel): Promise<boolean> {
    try {
      setDossier(await enregistrerVisuel(stockage, props.id, valeur));
      return true;
    } catch {
      return false;
    }
  }

  const donnees = donneesBilan(dossier);
  const etat = etatVerification(donnees);
  const actuel = bilanActuel(donnees);
  // Une vérification terminée se consulte ; on la reprend depuis le bilan pour la modifier.
  const verrouille = etat.termine;
  const avancement = compterControles(dossier.resultats);
  const progression = texteProgression(avancement);
  const visuel = dernierVisuel(dossier.visuel);
  const fiches = fichesActuelles(dossier.defauts);
  const totaux = totauxDefauts(fiches.map(f => f.fiche));
  const etapeActive = vue.type === 'point' ? etapeDuPoint(vue.id) : undefined;
  const point = vue.type === 'point' ? trouverPoint(vue.id) : undefined;
  const badgeBilan = actuel?.resume
    ? actuel.resume.withReservations
      ? { texte: 'Terminé avec réserves', ton: 'unverified' }
      : { texte: 'Terminé', ton: 'conforming' }
    : { texte: 'À terminer', ton: 'todo' };

  return (
    <>
      <EnTete
        titre={nomDossier(dossier)}
        reference={referenceDossier(dossier, t)}
        retour={retour}
      />
      <main className="contenu">
        <section className="carte avancement" aria-label={t('Avancement du tableau')}>
          <p>
            <strong>
              {visuel && <>{t('Visuel renseigné')} · </>}
              {t(progression.texte, { n: progression.n, total: avancement.total })}
            </strong>
          </p>
          {avancement.nonVerifies > 0 && (
            <p className="aide">
              {avancement.nonVerifies === 1
                ? t('1 point non vérifié')
                : t('{n} points non vérifiés', { n: avancement.nonVerifies })}
            </p>
          )}
          <progress value={avancement.renseignes} max={avancement.total} aria-hidden="true" />
        </section>

        {verrouille && (
          <p className="message" role="status">
            {t('Vérification terminée : consultation seule. '
              + 'Reprenez-la depuis le bilan pour la modifier.')}
          </p>
        )}

        <ol className="etapes" aria-label={t('Étapes de vérification')}>
          <Tuile
            libelle={t('Visuel')}
            badge={visuel ? t('Renseigné') : t('Facultatif')}
            ton={visuel ? 'conforming' : 'todo'}
            actif={vue.type === 'visuel'}
            ouvrir={() => ouvrir({ type: 'visuel' })}
          />
          {etapesAtelier.map(etape => {
            const badge = badgeDeLEtape(etape, dossier.resultats);
            return (
              <Tuile
                key={etape.id}
                libelle={t(etape.titreCourt)}
                badge={t(badge.libelle)}
                ton={badge.ton}
                actif={etape === etapeActive}
                ouvrir={() => ouvrir({ type: 'point', id: pointDeLEtape(etape, dossier) })}
              />
            );
          })}
          <Tuile
            libelle={t('Défauts')}
            badge={totaux.open
              ? t('{n} ouvert(s)', { n: totaux.open })
              : t('{n} fiche(s)', { n: totaux.sheets })}
            ton={totaux.open ? 'nonconforming' : 'todo'}
            actif={vue.type === 'defauts' || vue.type === 'nouveau-defaut'}
            ouvrir={() => ouvrir({ type: 'defauts' })}
          />
          <Tuile
            libelle={t('Bilan')}
            badge={t(badgeBilan.texte)}
            ton={badgeBilan.ton}
            actif={vue.type === 'bilan'}
            ouvrir={() => ouvrir({ type: 'bilan' })}
          />
        </ol>

        {vue.type === 'visuel' && (
          <AppreciationVisuelle
            key={dossier.id}
            valeur={visuel?.valeur}
            verrouille={verrouille}
            enregistrer={sauverVisuel}
            continuer={() => ouvrir({ type: 'point', id: pointsAtelier[0]!.id })}
          />
        )}

        {etapeActive && etapeActive.points.length > 1 && (
          <div className="choix-point" role="group" aria-label={t(etapeActive.titre)}>
            {etapeActive.points.map(id => (
              <button
                key={id}
                type="button"
                className="choix"
                aria-pressed={vue.type === 'point' && vue.id === id}
                onClick={() => ouvrir({ type: 'point', id })}
              >
                {t(libelleChoixPoint[id])}
              </button>
            ))}
          </div>
        )}

        {point && vue.type === 'point' && (
          <>
            <CartePoint
              key={point.id}
              point={point}
              titre={t(point.titre)}
              journal={dossier.resultats}
              defautsLies={fiches.filter(f => f.fiche.pointId === point.id).length}
              verrouille={verrouille}
              enregistrer={saisie => sauverResultat(point.id, saisie)}
              signalerDefaut={() =>
                ouvrir({ type: 'nouveau-defaut', pointId: point.id, retour: vue })}
            />
            <button
              type="button"
              className="principal grand"
              onClick={() => ouvrir(vueSuivante(point.id))}
            >
              {vueSuivante(point.id).type === 'bilan' ? t('Aller au bilan') : t('Contrôle suivant')}
              <IconeSuivant />
            </button>
          </>
        )}

        {vue.type === 'nouveau-defaut' && (
          <FormulaireDefaut
            dossier={dossier}
            pointId={vue.pointId}
            titrePoint={vue.pointId ? t(libelleChoixPoint[vue.pointId]) : undefined}
            annuler={() => ouvrir(vue.retour)}
            enregistre={suivant => {
              setDossier(suivant);
              ouvrir(vue.retour);
            }}
          />
        )}

        {vue.type === 'defauts' && (
          <SectionDefauts
            dossier={dossier}
            verrouille={verrouille}
            ajouter={() => ouvrir({ type: 'nouveau-defaut', retour: { type: 'defauts' } })}
            modifie={setDossier}
          />
        )}

        {vue.type === 'bilan' && (
          <button
            type="button"
            className="secondaire grand"
            onClick={() => props.navigation.aller({ nom: 'rapport', id: dossier.id })}
          >
            {t('Rapport : PDF, CSV, Excel')}
          </button>
        )}
        {vue.type === 'bilan' && (
          <SectionBilan
            dossier={dossier}
            modifie={setDossier}
            ouvrirPoint={id => ouvrir({ type: 'point', id })}
          />
        )}
      </main>
    </>
  );
}
