import { useRef, useState, type FormEvent } from 'react';
import { libelleChoixPoint } from '../controle/programme';
import { enregistrerComptage, enregistrerCorrection } from '../dossiers/depot';
import { enregistrerValidation } from '../dossiers/depot';
import type { Dossier } from '../dossiers/modele';
import { useLangue } from '../langue/LangueContexte';
import { pluriels } from '../langue/pluriels';
import type { PhotoPreparee } from '../photos/compression';
import { ChoixPhoto } from '../photos/ChoixPhoto';
import { VignettePhoto } from '../photos/VignettePhoto';
import { useStockage } from '../stockage/StockageContexte';
import { ErreurComptage, libelleEffort, niveauxEffort, type Effort } from './comptage';
import type { CodeErreurComptage } from './comptage';
import { messagesDefaut } from './FormulaireDefaut';
import {
  correctionActive,
  ErreurDefaut,
  evenementsDuDefaut,
  libelleSuivi,
  libelleZone,
  suiviDefaut,
  photosDuDefaut,
  type EvenementDefaut,
  type TypeEvenementDefaut,
} from './journal';

const libelleEvenement: Record<TypeEvenementDefaut, string> = {
  constat: 'Constat',
  correction: 'Correction',
  validation: 'Validation simple de correction',
  comptage: 'Comptage rectifié',
};

const libelleEtape = { initial: 'Photo du constat', correction: 'Photo de la correction',
  verification: 'Photo de la validation' };

const libellePhotoEvenement: Record<TypeEvenementDefaut, string> = {
  constat: 'Photo du constat',
  correction: 'Photo de la correction',
  validation: 'Photo de la validation',
  comptage: 'Photo du constat',
};

const MENTION_COURTE =
  'Contrôle indépendant non établi. Aucune autorisation électrique finale.';

const messagesComptage: Record<CodeErreurComptage, string> = {
  'comptage-invalide': 'Les quantités doivent être des nombres entiers supérieurs à zéro.',
  'justification-comptage': 'Justifiez la modification du comptage.',
};

type Action = 'correction' | 'comptage' | undefined;

function etatAffiche(journal: readonly EvenementDefaut[], dernier: EvenementDefaut) {
  const cle = suiviDefaut(journal, dernier.defautId);
  return { cle, texte: libelleSuivi[cle] };
}

export function CarteDefaut(props: {
  dossier: Dossier;
  dernier: EvenementDefaut;
  verrouille: boolean;
  modifie: (dossier: Dossier) => void;
}) {
  const { t, tp, langue } = useLangue();
  const stockage = useStockage();
  const { dossier, dernier, verrouille } = props;
  const fiche = dernier.fiche;
  const journal = dossier.defauts;
  const etat = etatAffiche(journal, dernier);
  const correction = correctionActive(journal, dernier.defautId);
  const resolu = etat.cle === 'resolu';
  const [action, setAction] = useState<Action>();
  const [texte, setTexte] = useState('');
  const [photo, setPhoto] = useState<PhotoPreparee>();
  const [photoEnCours, setPhotoEnCours] = useState(false);
  const [elements, setElements] = useState(String(fiche.counting.affectedQuantity));
  const [erreurs, setErreurs] = useState(String(fiche.counting.countedErrors));
  const [effort, setEffort] = useState<Effort | ''>(fiche.counting.effort ?? '');
  const [erreur, setErreur] = useState<string>();
  const [occupe, setOccupe] = useState(false);
  const verrou = useRef(false);
  const dateLocale = langue === 'ro' ? 'ro-RO' : 'fr-FR';

  function ouvrir(suivante: Action) {
    setAction(suivante);
    setTexte('');
    setPhoto(undefined);
    setErreur(undefined);
  }

  async function executer(travail: () => Promise<Dossier>) {
    if (verrou.current) return;
    verrou.current = true;
    setOccupe(true);
    setErreur(undefined);
    try {
      props.modifie(await travail());
      setAction(undefined);
    } catch (probleme) {
      if (probleme instanceof ErreurDefaut) setErreur(messagesDefaut[probleme.code]);
      else if (probleme instanceof ErreurComptage) setErreur(messagesComptage[probleme.code]);
      else setErreur(messagesDefaut.enregistrement);
    } finally {
      verrou.current = false;
      setOccupe(false);
    }
  }

  function envoyerCorrection(evenement: FormEvent) {
    evenement.preventDefault();
    if (!texte.trim()) {
      setErreur('Décrivez la correction réalisée avant d’enregistrer. La photo est facultative.');
      return;
    }
    void executer(() =>
      enregistrerCorrection(stockage, dossier.id, dernier.defautId, texte, photo));
  }

  function envoyerComptage(evenement: FormEvent) {
    evenement.preventDefault();
    const counting = {
      affectedQuantity: Number(elements),
      countedErrors: Number(erreurs),
      ...(effort ? { effort } : {}),
    };
    void executer(() =>
      enregistrerComptage(stockage, dossier.id, dernier.defautId, counting, texte));
  }

  function valider() {
    if (!correction) return;
    void executer(() =>
      enregistrerValidation(stockage, dossier.id, dernier.defautId, correction.id));
  }

  const photos = photosDuDefaut(journal, dernier.defautId);
  const evenements = evenementsDuDefaut(journal, dernier.defautId);

  return (
    <article className="carte defaut" data-etat={etat.cle}>
      <div className="ligne-haut">
        <h3>{fiche.description}</h3>
        <span className="statut" data-etat={etat.cle}>{t(etat.texte)}</span>
      </div>
      <p className="aide">
        {t(fiche.severity)}
        {fiche.blocking && <> · <strong>{t('Bloquant')}</strong></>}
        {fiche.pointId && <> · {t(libelleChoixPoint[fiche.pointId])}</>}
        {' · '}
        {t(fiche.defectType)}
      </p>
      <p className="aide">
        {tp(fiche.counting.countedErrors, pluriels.erreursComptees)}
        {' · '}{tp(fiche.counting.affectedQuantity, pluriels.elementsConcernes)}
        {fiche.affectedZone && <> · {t(libelleZone[fiche.affectedZone])}</>}
        {' · '}
        {fiche.employeeId || t('Non attribué')}
      </p>
      {fiche.correction && <p>{t('Correction réalisée :')} {fiche.correction}</p>}

      {photos.length > 0 && (
        <div className="vignettes">
          {photos.map(p => (
            <VignettePhoto key={p.photo} id={p.photo} legende={t(libelleEtape[p.etape])} />
          ))}
        </div>
      )}

      {!verrouille && !action && (
        <div className="actions">
          {!resolu && (
            <button
              type="button"
              className="secondaire"
              disabled={occupe}
              onClick={() => ouvrir('correction')}
            >
              {t('Correction du défaut')}
            </button>
          )}
          {!resolu && correction && (
            <button type="button" className="principal" disabled={occupe} onClick={valider}>
              {t('Valider conforme')}
            </button>
          )}
          <button
            type="button"
            className="secondaire"
            disabled={occupe}
            onClick={() => ouvrir('comptage')}
          >
            {t('Rectifier le comptage')}
          </button>
        </div>
      )}
      {!verrouille && !resolu && !correction && !action && (
        <p className="aide">
          {t('Enregistrez la correction pour activer Valider conforme.')}
        </p>
      )}

      {action === 'correction' && (
        <form className="formulaire-resultat" onSubmit={envoyerCorrection} noValidate>
          <label className="champ">
            <span>{t('Correction réalisée')} · {t('obligatoire')}</span>
            <textarea rows={3} maxLength={4000} autoFocus value={texte}
              onChange={e => setTexte(e.target.value)} />
          </label>
          <ChoixPhoto photo={photo} changer={setPhoto} occupe={setPhotoEnCours} />
          <div className="actions">
            <button type="button" className="secondaire" onClick={() => ouvrir(undefined)}>
              {t('Annuler')}
            </button>
            <button type="submit" className="principal" disabled={occupe || photoEnCours}>
              {occupe ? t('Enregistrement…') : t('Enregistrer la correction')}
            </button>
          </div>
        </form>
      )}

      {action === 'comptage' && (
        <form className="formulaire-resultat" onSubmit={envoyerComptage} noValidate>
          <p className="aide">
            {t('Une erreur peut toucher plusieurs éléments : 10 étiquettes mal imprimées '
              + 'par la même erreur = 1 erreur, 10 éléments.')}
          </p>
          <div className="deux-champs">
            <label className="champ">
              <span>{t('Éléments concernés')}</span>
              <input type="number" inputMode="numeric" min={1} step={1} value={elements}
                onChange={e => setElements(e.target.value)} />
            </label>
            <label className="champ">
              <span>{t('Erreurs comptées')}</span>
              <input type="number" inputMode="numeric" min={1} step={1} value={erreurs}
                onChange={e => setErreurs(e.target.value)} />
            </label>
          </div>
          <label className="champ">
            <span>{t('Effort de correction')} · {t('facultatif')}</span>
            <select value={effort} onChange={e => setEffort(e.target.value as Effort | '')}>
              <option value="">{t('Non précisé')}</option>
              {niveauxEffort.map(n => <option key={n} value={n}>{t(libelleEffort[n])}</option>)}
            </select>
          </label>
          <label className="champ">
            <span>{t('Justification')} · {t('obligatoire')}</span>
            <textarea rows={2} maxLength={4000} value={texte}
              onChange={e => setTexte(e.target.value)} />
          </label>
          <div className="actions">
            <button type="button" className="secondaire" onClick={() => ouvrir(undefined)}>
              {t('Annuler')}
            </button>
            <button type="submit" className="principal" disabled={occupe}>
              {t('Enregistrer le comptage')}
            </button>
          </div>
        </form>
      )}

      {erreur && <p className="message erreur" role="alert">{t(erreur)}</p>}

      <details className="historique">
        <summary>{t('Historique')} · {evenements.length}</summary>
        <ol>
          {evenements.map(e => (
            <li key={e.id}>
              <strong>{t(libelleEvenement[e.type])}</strong>
              <span>{new Date(e.le).toLocaleString(dateLocale)} · {e.auteur}</span>
              {e.motif && e.type !== 'validation' && <span>{e.motif}</span>}
              {e.type === 'validation' && (
                <span>{t(MENTION_COURTE)}</span>
              )}
              {e.photo && (
                <VignettePhoto id={e.photo} legende={t(libellePhotoEvenement[e.type])} />
              )}
            </li>
          ))}
        </ol>
      </details>
    </article>
  );
}
