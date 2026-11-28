import { useCallback, useEffect, useState } from 'react';
import type { Navigation } from '../application/navigation';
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
import { enregistrerResultat, enregistrerVisuel, lireDossier } from '../dossiers/depot';
import { nomDossier, type Dossier } from '../dossiers/modele';
import { dernierVisuel, type ValeurVisuel } from '../dossiers/visuel';
import { useLangue } from '../langue/LangueContexte';
import { useStockage } from '../stockage/StockageContexte';
import { AppreciationVisuelle } from './AppreciationVisuelle';
import { CartePoint } from './CartePoint';
import { EnTete } from './EnTete';
import { IconeSuivant } from './icones';

type Vue = { type: 'visuel' } | { type: 'point'; id: IdPoint };

/** Écran d'ouverture : Visuel si rien n'est fait, sinon le premier point à faire. */
function vueInitiale(dossier: Dossier): Vue {
  if (dossier.resultats.length === 0 && dossier.visuel.length === 0) return { type: 'visuel' };
  const aFaire = pointsAtelier.find(p => !dernierResultat(dossier.resultats, p.id));
  return { type: 'point', id: (aFaire ?? pointsAtelier.at(-1)!).id };
}

/** Point suivant dans l'ordre du programme, ou undefined après le dernier. */
function pointSuivant(id: IdPoint): IdPoint | undefined {
  const index = pointsAtelier.findIndex(p => p.id === id);
  return pointsAtelier[index + 1]?.id;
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

  const avancement = compterControles(dossier.resultats);
  const progression = texteProgression(avancement);
  const visuel = dernierVisuel(dossier.visuel);
  const etapeActive = vue.type === 'point' ? etapeDuPoint(vue.id) : undefined;
  const point = vue.type === 'point' ? trouverPoint(vue.id) : undefined;
  const suivant = vue.type === 'point' ? pointSuivant(vue.id) : undefined;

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

        <ol className="etapes" aria-label={t('Étapes de vérification')}>
          <li>
            <button
              type="button"
              className="etape"
              aria-current={vue.type === 'visuel' ? 'step' : undefined}
              onClick={() => ouvrir({ type: 'visuel' })}
            >
              <span>{t('Visuel')}</span>
              <small data-ton={visuel ? 'conforming' : 'todo'}>
                {visuel ? t('Renseigné') : t('Facultatif')}
              </small>
            </button>
          </li>
          {etapesAtelier.map(etape => {
            const badge = badgeDeLEtape(etape, dossier.resultats);
            return (
              <li key={etape.id}>
                <button
                  type="button"
                  className="etape"
                  aria-current={etape === etapeActive ? 'step' : undefined}
                  onClick={() => ouvrir({ type: 'point', id: pointDeLEtape(etape, dossier) })}
                >
                  <span>{t(etape.titreCourt)}</span>
                  <small data-ton={badge.ton}>{t(badge.libelle)}</small>
                </button>
              </li>
            );
          })}
        </ol>

        {vue.type === 'visuel' && (
          <AppreciationVisuelle
            key={dossier.id}
            valeur={visuel?.valeur}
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

        {point && (
          <CartePoint
            key={point.id}
            point={point}
            titre={t(point.titre)}
            journal={dossier.resultats}
            enregistrer={saisie => sauverResultat(point.id, saisie)}
          />
        )}

        {suivant && (
          <button
            type="button"
            className="principal grand"
            onClick={() => ouvrir({ type: 'point', id: suivant })}
          >
            {t('Contrôle suivant')}
            <IconeSuivant />
          </button>
        )}
      </main>
    </>
  );
}
