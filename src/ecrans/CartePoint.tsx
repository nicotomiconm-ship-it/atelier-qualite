import { useRef, useState, type FormEvent } from 'react';
import { aidePoint, ID_MATERIEL, type PointAtelier } from '../controle/programme';
import {
  dernierResultat,
  ErreurResultat,
  etatsResultat,
  libelleResultat,
  motifNonVerificationExige,
  type CodeErreurResultat,
  type EtatResultat,
  type EvenementResultat,
  type SaisieResultat,
} from '../controle/resultats';
import { useLangue } from '../langue/LangueContexte';
import { pluriels } from '../langue/pluriels';
import { IconeCoche, IconePlus } from './icones';

const messagesErreur: Record<CodeErreurResultat | 'enregistrement', string> = {
  'point-inconnu': 'Enregistrement impossible. Votre saisie est conservée.',
  'journal-plein': 'La limite du journal est atteinte. Aucune donnée n’a été effacée.',
  'texte-trop-long': 'Texte trop long : 4 000 caractères au maximum.',
  'motif-correction': 'Précisez le motif de la correction.',
  'justification-non-applicable': 'Justifiez le résultat Non applicable.',
  'motif-materiel': 'Indiquez le motif de non-vérification du matériel.',
  'motif-continuite': 'Indiquez le repère et la raison pour la liaison non vérifiée.',
  'identifiant-deja-utilise': 'Enregistrement impossible. Votre saisie est conservée.',
  'defaut-incompatible': 'Enregistrement impossible. Votre saisie est conservée.',
  enregistrement: 'Enregistrement impossible. Votre saisie est conservée.',
};

type CodeMessage = keyof typeof messagesErreur;

/** Un choix ouvre un formulaire s'il demande un texte ; sinon il s'enregistre en un clic. */
function demandeFormulaire(point: PointAtelier, choix: EtatResultat, aDejaUnResultat: boolean) {
  return (
    aDejaUnResultat
    || motifNonVerificationExige(point.id, choix)
    || (choix === 'not-applicable' && point.justificationNonApplicableObligatoire)
  );
}

/** Libellé du champ de justification selon le choix. */
function libelleJustification(point: PointAtelier, choix: EtatResultat): string | undefined {
  if (choix === 'not-applicable') return 'Justification du résultat Non applicable';
  if (!motifNonVerificationExige(point.id, choix)) return undefined;
  return point.id === ID_MATERIEL
    ? 'Pourquoi le matériel n’a-t-il pas été vérifié ?'
    : 'Repère de la liaison et motif de la réserve';
}

function aideJustification(point: PointAtelier, choix: EtatResultat): string {
  if (choix === 'not-applicable') {
    return 'Expliquez pourquoi le contrôle ne s’applique pas à ce tableau.';
  }
  return point.id === ID_MATERIEL
    ? 'Indiquez ce qui a empêché le contrôle. Ce motif ne crée pas de défaut.'
    : 'Exemple : liaison X4:3 inaccessible.';
}

export function CartePoint(props: {
  point: PointAtelier;
  titre: string;
  journal: readonly EvenementResultat[];
  defautsLies: number;
  verrouille: boolean;
  enregistrer: (saisie: SaisieResultat) => Promise<void>;
  /** « Non conforme » ouvre la fiche de défaut, comme l'ancienne version. */
  signalerDefaut: () => void;
}) {
  const { t, tp, langue } = useLangue();
  const { point, verrouille } = props;
  const actuel = dernierResultat(props.journal, point.id);
  const historique = props.journal.filter(e => e.point === point.id);
  const [choix, setChoix] = useState<EtatResultat>();
  const [justification, setJustification] = useState('');
  const [motif, setMotif] = useState('');
  const [erreur, setErreur] = useState<CodeMessage>();
  const [occupe, setOccupe] = useState(false);
  const verrou = useRef(false);

  function vider() {
    setChoix(undefined);
    setJustification('');
    setMotif('');
  }

  async function sauver(saisie: SaisieResultat): Promise<boolean> {
    if (verrou.current) return false;
    verrou.current = true;
    setOccupe(true);
    setErreur(undefined);
    try {
      await props.enregistrer(saisie);
      return true;
    } catch (probleme) {
      setErreur(probleme instanceof ErreurResultat ? probleme.code : 'enregistrement');
      return false;
    } finally {
      verrou.current = false;
      setOccupe(false);
    }
  }

  async function choisir(etat: EtatResultat) {
    setErreur(undefined);
    if (etat === 'nonconforming') {
      vider();
      props.signalerDefaut();
      return;
    }
    if (demandeFormulaire(point, etat, Boolean(actuel))) {
      vider();
      setChoix(etat);
      return;
    }
    if (await sauver({ resultat: etat })) vider();
  }

  async function valider(evenement: FormEvent) {
    evenement.preventDefault();
    if (!choix) return;
    const saisie = { resultat: choix, justification, motifCorrection: motif };
    if (await sauver(saisie)) vider();
  }

  const champJustification = choix && libelleJustification(point, choix);
  const dateLocale = langue === 'ro' ? 'ro-RO' : 'fr-FR';

  return (
    <section className="carte point" aria-labelledby={'titre-' + point.id}>
      <h2 id={'titre-' + point.id}>{props.titre}</h2>
      <p className="aide">{t(aidePoint[point.id])}</p>

      <div className="choix-resultat" role="group" aria-label={props.titre}>
        {etatsResultat.map(etat => (
          <button
            key={etat}
            type="button"
            className="choix"
            data-etat={etat}
            aria-pressed={(choix ?? actuel?.resultat) === etat}
            disabled={occupe || verrouille}
            onClick={() => void choisir(etat)}
          >
            {t(libelleResultat[etat])}
            {actuel?.resultat === etat && !choix && <IconeCoche />}
          </button>
        ))}
      </div>

      {actuel && !choix && (
        <div className="resultat-actuel" role="status">
          <p>
            <strong>{t('Résultat enregistré :')}</strong> {t(libelleResultat[actuel.resultat])}
          </p>
          {actuel.justification && <p>{actuel.justification}</p>}
          {actuel.commentaire && <p>{actuel.commentaire}</p>}
          {actuel.resultat === 'nonconforming' && (
            <p className="aide">{tp(props.defautsLies, pluriels.defautsLies)}</p>
          )}
        </div>
      )}

      {actuel?.resultat === 'nonconforming' && !choix && !verrouille && (
        <button type="button" className="secondaire grand" onClick={props.signalerDefaut}>
          <IconePlus />
          {t('Ajouter un défaut')}
        </button>
      )}

      {choix && (
        <form className="formulaire-resultat" onSubmit={valider} noValidate>
          <p>
            <strong>{t(libelleResultat[choix])}</strong>
          </p>
          {actuel && (
            <ChampTexte
              libelle={t('Motif de la correction')}
              aide={t('Expliquez pourquoi le résultat précédent est remplacé.')}
              valeur={motif}
              changer={setMotif}
              premier
            />
          )}
          {champJustification && (
            <ChampTexte
              libelle={t(champJustification)}
              aide={t(aideJustification(point, choix))}
              valeur={justification}
              changer={setJustification}
              premier={!actuel}
            />
          )}
          <div className="actions">
            <button type="button" className="secondaire" disabled={occupe} onClick={vider}>
              {t('Annuler')}
            </button>
            <button type="submit" className="principal" disabled={occupe}>
              {occupe ? t('Enregistrement…') : t('Enregistrer')}
            </button>
          </div>
        </form>
      )}

      {erreur && <p className="message erreur" role="alert">{t(messagesErreur[erreur])}</p>}

      {historique.length > 0 && (
        <details className="historique">
          <summary>{t('Historique')} · {historique.length}</summary>
          <ol>
            {historique.map(evenement => (
              <li key={evenement.id}>
                <strong>
                  {t(evenement.action === 'initial' ? 'Saisie initiale' : 'Correction')}
                  {' · '}
                  {t(libelleResultat[evenement.resultat])}
                </strong>
                <span>
                  {new Date(evenement.le).toLocaleString(dateLocale)} · {evenement.auteur}
                </span>
                {evenement.motifCorrection && <span>{t(evenement.motifCorrection)}</span>}
                {evenement.justification && <span>{evenement.justification}</span>}
                {evenement.commentaire && <span>{evenement.commentaire}</span>}
              </li>
            ))}
          </ol>
        </details>
      )}
    </section>
  );
}

function ChampTexte(props: {
  libelle: string;
  aide: string;
  valeur: string;
  changer: (valeur: string) => void;
  premier?: boolean;
}) {
  const { t } = useLangue();
  return (
    <label className="champ">
      <span>
        {props.libelle} · {t('obligatoire')}
      </span>
      <small>{props.aide}</small>
      <textarea
        required
        rows={3}
        maxLength={4000}
        autoFocus={props.premier}
        value={props.valeur}
        onChange={e => props.changer(e.target.value)}
      />
    </label>
  );
}
