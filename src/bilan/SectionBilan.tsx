import { useRef, useState, type FormEvent } from 'react';
import { libelleChoixPoint, type IdPoint } from '../controle/programme';
import { enregistrerFin, enregistrerReprise } from '../dossiers/depot';
import { donneesBilan, type Dossier } from '../dossiers/modele';
import { useLangue } from '../langue/LangueContexte';
import { useStockage } from '../stockage/StockageContexte';
import {
  bilanActuel,
  ErreurBilan,
  etatVerification,
  resumeBilan,
  type CodeErreurBilan,
  type DetailReserve,
  type ResumeBilan,
} from './bilan';
import { Info } from '../ecrans/Info';
import { BlocsQualiteVue } from './BlocsQualite';
import { defautsDuPointResolus } from './conformite';
import { blocsQualite } from './lignes-qualite';

const messages: Record<CodeErreurBilan | 'enregistrement', string> = {
  'deja-termine': 'Vérification déjà terminée : reprenez-la avant un nouveau bilan.',
  'aucun-travail': 'Un contrôle ou un défaut doit être enregistré avant de terminer.',
  'rien-a-reprendre': 'Aucune vérification terminée à reprendre.',
  'motif-reprise': 'Indiquez le motif de la reprise.',
  'texte-trop-long': 'Texte trop long : 4 000 caractères au maximum.',
  'journal-plein': 'La limite du journal est atteinte. Aucune donnée n’a été effacée.',
  enregistrement: 'Enregistrement impossible. Votre saisie est conservée.',
};

const libelleReserve: Record<DetailReserve['kind'], string> = {
  todo: 'À faire — aucun résultat saisi',
  unverified: 'Non vérifié',
  nonconforming: 'Non conforme',
  defect: 'Défaut ouvert',
};

export const PORTEE_BILAN =
  'Fin du contrôle hors tension uniquement. La résolution des défauts, l’acceptation '
  + 'technique finale, la supervision et l’autorisation de mise sous tension restent '
  + 'distinctes. Ce bilan n’accorde aucune autorisation électrique ou de livraison et ne '
  + 'modifie aucune note historique.';

/** Identité du bilan enregistré : tableau, réalisateurs, vérificateur, date de fin. */
function EnteteBilan(props: { resume: ResumeBilan }) {
  const { t, langue } = useLangue();
  const r = props.resume;
  const lignes: [string, string][] = [
    ['Tableau', r.reference],
    ...(r.manufacturer ? [['Réalisé par', r.manufacturer] as [string, string]] : []),
    ['Vérificateur', r.verifier],
    ['Date de fin', new Date(r.endedAt).toLocaleString(langue === 'ro' ? 'ro-RO' : 'fr-FR')],
  ];
  return (
    <dl className="faits">
      {lignes.map(([libelle, valeur]) => (
        <div key={libelle}><dt>{t(libelle)}</dt><dd>{valeur}</dd></div>
      ))}
    </dl>
  );
}

export const MENTION_POINT_CORRIGE = 'défaut corrigé et validé';

function ListeReserves(props: {
  resume: ResumeBilan;
  defauts: Dossier['defauts'];
  ouvrir: (point: IdPoint) => void;
}) {
  const { t } = useLangue();
  const { resume } = props;
  const corrige = (detail: DetailReserve) =>
    detail.kind === 'nonconforming'
    && detail.pointId !== undefined
    && defautsDuPointResolus(props.defauts, detail.pointId);
  if (!resume.withReservations) return null;
  const dejaListee = (ligne: string) =>
    resume.reservationDetails.some(d => d.kind === 'unverified' && d.text === ligne);
  const notesManuelles = resume.reservations.split('\n').filter(l => l && !dejaListee(l));
  return (
    <div className="reserves">
      <strong>{t('Réserves')}</strong>
      <ul>
        {resume.reservationDetails.map((detail, index) => (
          <li key={index}>
            <span>
              {detail.pointId && <>{t(libelleChoixPoint[detail.pointId])} — </>}
              {t(libelleReserve[detail.kind])}
              {corrige(detail) && <> — {t(MENTION_POINT_CORRIGE)}</>}
            </span>
            {detail.text && <span className="aide">{detail.text}</span>}
            {detail.pointId && (
              <button type="button" className="lien" onClick={() => props.ouvrir(detail.pointId!)}>
                {t('Ouvrir la vérification')}
              </button>
            )}
          </li>
        ))}
        {notesManuelles.map(note => <li key={note}>{note}</li>)}
      </ul>
    </div>
  );
}

export function SectionBilan(props: {
  dossier: Dossier;
  modifie: (dossier: Dossier) => void;
  ouvrirPoint: (point: IdPoint) => void;
}) {
  const { t } = useLangue();
  const stockage = useStockage();
  const { dossier } = props;
  const donnees = donneesBilan(dossier);
  const actuel = bilanActuel(donnees);
  const etat = etatVerification(donnees);
  const blocs = blocsQualite(dossier.defauts, dossier.bilans);
  const [reserves, setReserves] = useState('');
  const [observation, setObservation] = useState('');
  const [motif, setMotif] = useState('');
  const [reprise, setReprise] = useState(false);
  const [erreur, setErreur] = useState<keyof typeof messages>();
  const [occupe, setOccupe] = useState(false);
  const verrou = useRef(false);

  async function executer(travail: () => Promise<Dossier>) {
    if (verrou.current) return;
    verrou.current = true;
    setOccupe(true);
    setErreur(undefined);
    try {
      props.modifie(await travail());
      setReprise(false);
      setMotif('');
    } catch (probleme) {
      setErreur(probleme instanceof ErreurBilan ? probleme.code : 'enregistrement');
    } finally {
      verrou.current = false;
      setOccupe(false);
    }
  }

  function terminer(evenement: FormEvent) {
    evenement.preventDefault();
    void executer(() => enregistrerFin(stockage, dossier.id, { reserves, observation }));
  }

  function reprendre(evenement: FormEvent) {
    evenement.preventDefault();
    if (!motif.trim()) {
      setErreur('motif-reprise');
      return;
    }
    void executer(() => enregistrerReprise(stockage, dossier.id, motif));
  }

  if (actuel?.resume) {
    const r = actuel.resume;
    return (
      <section className="carte bilan" data-reserves={r.withReservations}>
        <h2>
          {r.withReservations
            ? t('Vérification terminée avec réserves')
            : t('Vérification terminée sans réserve')}
        </h2>
        <EnteteBilan resume={r} />
        <BlocsQualiteVue blocs={blocs} />
        <ListeReserves resume={r} defauts={dossier.defauts} ouvrir={props.ouvrirPoint} />
        {r.observation && (
          <p><strong>{t('Observation finale')}</strong><br />{r.observation}</p>
        )}
        <Info><p>{t(PORTEE_BILAN)}</p></Info>
        {reprise ? (
          <form className="formulaire-resultat" onSubmit={reprendre} noValidate>
            <label className="champ">
              <span>{t('Motif de la reprise')} · {t('obligatoire')}</span>
              <textarea rows={2} maxLength={4000} autoFocus value={motif}
                onChange={e => setMotif(e.target.value)} />
            </label>
            <div className="actions">
              <button type="button" className="secondaire" onClick={() => setReprise(false)}>
                {t('Annuler')}
              </button>
              <button type="submit" className="principal" disabled={occupe}>
                {t('Reprendre la vérification')}
              </button>
            </div>
          </form>
        ) : (
          <button type="button" className="secondaire grand" onClick={() => setReprise(true)}>
            {t('Reprendre la vérification')}
          </button>
        )}
        {erreur && <p className="message erreur" role="alert">{t(messages[erreur])}</p>}
      </section>
    );
  }

  const apercu = resumeBilan(donnees, dossier.verificateur, new Date().toISOString(), reserves);
  return (
    <section className="carte bilan">
      <h2>{t('Fin de la vérification')}</h2>
      <p className="aide">{t('État actuel du tableau')}</p>
      <BlocsQualiteVue blocs={blocs} />
      <ListeReserves resume={apercu} defauts={dossier.defauts} ouvrir={props.ouvrirPoint} />
      <form className="formulaire" onSubmit={terminer} noValidate>
        <fieldset disabled={occupe}>
          <label className="champ">
            <span>{t('Réserves')} · {t('facultatif')}</span>
            <small>{t('Une réserve écrite rend le bilan « avec réserves ».')}</small>
            <textarea rows={2} maxLength={4000} value={reserves}
              onChange={e => setReserves(e.target.value)} />
          </label>
          <label className="champ">
            <span>{t('Observation finale')} · {t('facultatif')}</span>
            <small>{t('Commentaire libre ; « RAS » ne crée pas de réserve.')}</small>
            <textarea rows={2} maxLength={4000} value={observation}
              onChange={e => setObservation(e.target.value)} />
          </label>
          {!etat.travail && <p className="aide">{t(messages['aucun-travail'])}</p>}
          <button type="submit" className="principal grand" disabled={!etat.travail}>
            {t('Terminer la vérification')}
          </button>
        </fieldset>
      </form>
      <Info><p>{t(PORTEE_BILAN)}</p></Info>
      {erreur && <p className="message erreur" role="alert">{t(messages[erreur])}</p>}
    </section>
  );
}
