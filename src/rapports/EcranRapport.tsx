import { useEffect, useMemo, useState } from 'react';
import type { Navigation } from '../application/navigation';
import { TableauProfil } from '../bilan/BlocsQualite';
import {
  AIDE_ARRIVEE,
  lignesArrivee,
  lignesConformite,
  MENTION_PROVISOIRE,
  TITRE_ARRIVEE,
  TITRE_CONFORMITE,
} from '../bilan/lignes-qualite';
import { MENTION_POINT_CORRIGE, PORTEE_BILAN } from '../bilan/SectionBilan';
import { libelleChoixPoint } from '../controle/programme';
import { lireDossier } from '../dossiers/depot';
import type { Dossier } from '../dossiers/modele';
import { IconeRetour } from '../ecrans/icones';
import { useLangue } from '../langue/LangueContexte';
import { telecharger } from '../sauvegarde/fichiers';
import { useStockage } from '../stockage/StockageContexte';
import { construireRapport, nomFichierRapport, type RapportTableau } from './contenu';
import { csvDefauts } from './csv';
import { classeurRapport } from './excel';

const libelleEtapePhoto = {
  initial: 'Photo du constat',
  correction: 'Photo de la correction',
  verification: 'Photo de la validation',
};

const libelleReserve = {
  todo: 'À faire — aucun résultat saisi',
  unverified: 'Non vérifié',
  nonconforming: 'Non conforme',
  defect: 'Défaut ouvert',
};

/** Charge les photos du rapport en adresses locales, libérées en quittant l'écran. */
function usePhotos(rapport?: RapportTableau): { adresses: Map<string, string>; pretes: boolean } {
  const stockage = useStockage();
  const [etat, setEtat] = useState({ adresses: new Map<string, string>(), pretes: false });
  useEffect(() => {
    if (!rapport) return;
    let actif = true;
    const adresses = new Map<string, string>();
    const ids = rapport.defauts.flatMap(d => d.photos.map(p => p.photo));
    void Promise.all(ids.map(async id => {
      const photo = await stockage.lirePhoto(id).catch(() => undefined);
      if (!photo) return;
      const blob = new Blob([photo.octets], { type: photo.type });
      adresses.set(id, URL.createObjectURL(blob));
    })).then(() => {
      if (actif) setEtat({ adresses, pretes: true });
    });
    return () => {
      actif = false;
      adresses.forEach(adresse => URL.revokeObjectURL(adresse));
    };
  }, [stockage, rapport]);
  return etat;
}

export function EcranRapport(props: { id: string; navigation: Navigation }) {
  const { t, langue } = useLangue();
  const stockage = useStockage();
  const [dossier, setDossier] = useState<Dossier | null>();
  const locale = langue === 'ro' ? 'ro-RO' : 'fr-FR';
  const date = (iso: string) => (iso ? new Date(iso).toLocaleString(locale) : '');

  useEffect(() => {
    void lireDossier(stockage, props.id).then(lu => setDossier(lu ?? null));
  }, [stockage, props.id]);

  const rapport = useMemo(
    () => (dossier ? construireRapport(dossier, new Date().toISOString()) : undefined),
    [dossier],
  );
  const photos = usePhotos(rapport);

  if (dossier === undefined) return <p className="demarrage">{t('Chargement…')}</p>;
  if (!rapport) return <p className="demarrage">{t('Tableau introuvable.')}</p>;

  const b = rapport.bilan;
  const premier = rapport.qualite.premier;
  const exporterCsv = () =>
    telecharger(nomFichierRapport(rapport, '.csv'), csvDefauts([rapport], t, date));
  const exporterExcel = () =>
    telecharger(nomFichierRapport(rapport, '.xlsx'), classeurRapport(rapport, t, date));

  return (
    <div className="ecran-rapport">
      <div className="barre-rapport">
        <button type="button" className="retour" onClick={props.navigation.retour}>
          <IconeRetour />
          <span>{t('Retour')}</span>
        </button>
        <div className="actions">
          <button
            type="button"
            className="principal"
            disabled={!photos.pretes}
            onClick={() => window.print()}
          >
            {t('Imprimer / PDF')}
          </button>
          <button type="button" className="secondaire" onClick={exporterCsv}>CSV</button>
          <button type="button" className="secondaire" onClick={exporterExcel}>Excel</button>
        </div>
        <p className="aide">
          {t('Pour un PDF : « Imprimer / PDF », puis choisissez « Enregistrer en PDF » '
            + 'comme imprimante.')}
        </p>
      </div>

      <article className="rapport">
        <header>
          <p className="rapport-marque">Atelier Qualité</p>
          <h1>{t('Rapport de vérification')}</h1>
          <p className="rapport-nom">{rapport.nom}</p>
        </header>

        <dl className="rapport-identite">
          <div><dt>{t('Projet')}</dt><dd>{rapport.projet}</dd></div>
          <div><dt>{t('Réalisation du tableau')}</dt><dd>{t(rapport.realisation)}</dd></div>
          <div><dt>{t('Réalisé par')}</dt><dd>{rapport.realisateurs}</dd></div>
          <div><dt>{t('Vérificateur')}</dt><dd>{rapport.verificateur}</dd></div>
          <div><dt>{t('Statut')}</dt><dd>{t(rapport.libelleStatut)}</dd></div>
          <div>
            <dt>{t('Vérification visuelle')}</dt>
            <dd>{rapport.visuel ? t(rapport.visuel) : '—'}</dd>
          </div>
        </dl>

        <section>
          <h2>
            {rapport.bilanTermine
              ? b.withReservations
                ? t('Vérification terminée avec réserves')
                : t('Vérification terminée sans réserve')
              : t('État actuel du tableau')}
          </h2>
          {rapport.bilanTermine && (
            <p>{t('Date de fin')} : <strong>{date(b.endedAt)}</strong></p>
          )}
          <h3>{t(TITRE_ARRIVEE)}</h3>
          {premier.etat === 'provisoire' && <p>{t(MENTION_PROVISOIRE)}</p>}
          <TableauProfil blocs={rapport.qualite} className="rapport-table rapport-profil" />
          <table className="rapport-chiffres">
            <tbody>
              {lignesArrivee(premier).map(([libelle, valeur]) => (
                <tr key={libelle}><th>{t(libelle)}</th><td>{valeur}</td></tr>
              ))}
            </tbody>
          </table>
          <p className="aide">{t(AIDE_ARRIVEE)}</p>
          <h3>{t(TITRE_CONFORMITE)}</h3>
          <table className="rapport-chiffres">
            <tbody>
              {lignesConformite(rapport.qualite.conformite, t).map(([libelle, valeur]) => (
                <tr key={libelle}><th>{t(libelle)}</th><td>{valeur}</td></tr>
              ))}
            </tbody>
          </table>
          {b.withReservations && (
            <>
              <h3>{t('Réserves')}</h3>
              <ul>
                {b.reservationDetails.map((r, i) => (
                  <li key={i}>
                    {r.pointId && <>{t(libelleChoixPoint[r.pointId])} — </>}
                    {t(libelleReserve[r.kind])}
                    {r.kind === 'nonconforming' && r.pointId
                      && rapport.pointsCorriges.includes(r.pointId)
                      && <> — {t(MENTION_POINT_CORRIGE)}</>}
                    {r.text && <> : {r.text}</>}
                  </li>
                ))}
                {b.reservations.split('\n').filter(Boolean)
                  .filter(l => !b.reservationDetails.some(d => d.text === l))
                  .map(l => <li key={l}>{l}</li>)}
              </ul>
            </>
          )}
          {b.observation && (
            <p><strong>{t('Observation finale')} :</strong> {b.observation}</p>
          )}
        </section>

        <section>
          <h2>{t('Contrôles')}</h2>
          <table className="rapport-table">
            <thead>
              <tr><th>{t('Contrôle')}</th><th>{t('Résultat')}</th><th>{t('Précisions')}</th></tr>
            </thead>
            <tbody>
              {rapport.controles.map(c => (
                <tr key={c.point}>
                  <td>{t(c.titre)}</td>
                  <td>{t(c.resultat)}</td>
                  <td>{[c.justification, c.commentaire].filter(Boolean).join(' — ')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section>
          <h2>{t('Défauts')}</h2>
          {rapport.defauts.length === 0 && <p>{t('Aucun défaut enregistré.')}</p>}
          {rapport.defauts.map(d => (
            <div className="rapport-defaut" key={d.numero}>
              <h3>{d.numero}. {d.description}</h3>
              <p>
                {t(d.gravite)}{d.bloquant && <> · {t('Bloquant')}</>} · {t(d.type)}
                {d.point && <> · {t(d.point)}</>} · <strong>{t(d.suivi)}</strong>
              </p>
              <p>
                {t('{erreurs} erreur(s) · {elements} élément(s) concerné(s)', {
                  erreurs: d.erreurs,
                  elements: d.elements,
                })}
                {d.zone && <> · {t(d.zone)}</>}
                {d.salarie && <> · {d.salarie}</>} · {date(d.constateLe)}
              </p>
              {d.correction && <p>{t('Correction réalisée :')} {d.correction}</p>}
              {d.photos.length > 0 && (
                <div className="rapport-photos">
                  {d.photos.map(p => photos.adresses.get(p.photo) && (
                    <figure key={p.photo}>
                      <img src={photos.adresses.get(p.photo)} alt={t(libelleEtapePhoto[p.etape])} />
                      <figcaption>{t(libelleEtapePhoto[p.etape])}</figcaption>
                    </figure>
                  ))}
                </div>
              )}
            </div>
          ))}
        </section>

        <footer>
          <p>{t(PORTEE_BILAN)}</p>
          <p>{t('Rapport généré le')} {date(rapport.genereLe)}</p>
        </footer>
      </article>
    </div>
  );
}
