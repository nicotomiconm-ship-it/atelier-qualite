import { useRef, useState, type ChangeEvent } from 'react';
import { useLangue } from '../langue/LangueContexte';
import type { EtatPersistance } from '../stockage/persistance';
import { useStockage } from '../stockage/StockageContexte';
import type { ContenuComplet } from '../stockage/types';
import { lireTexte, telecharger } from './fichiers';
import { ErreurSauvegarde, EXTENSION, type CodeErreurSauvegarde } from './format';
import {
  analyserSauvegarde,
  confirmerExport,
  exporterSauvegarde,
  remplacerParSauvegarde,
} from './service';

const messagesErreur: Record<CodeErreurSauvegarde, string> = {
  illisible: 'Ce fichier est illisible.',
  format: 'Ce fichier n’est pas une sauvegarde Atelier Qualité.',
  version: 'Cette sauvegarde vient d’une autre version de l’application.',
  structure: 'Ce fichier est incomplet.',
  integrite: 'Ce fichier a été modifié ou abîmé : import refusé.',
  photo: 'Une photo du fichier est abîmée : import refusé.',
};

const protections: Record<EtatPersistance, string> = {
  protege: 'Protégées',
  'non-protege': 'Non protégées : sauvegardez souvent',
  inconnu: 'Non disponible sur ce navigateur',
};

/** Le texte est gardé en français et traduit à l'affichage. */
type Message = { ton: 'succes' | 'erreur'; texte: string };
type ImportEnAttente = { contenu: ContenuComplet; dossiers: number; photos: number };

export function SauvegardePanneau(props: {
  dossiers: number;
  photos: number;
  derniereSauvegarde?: string;
  persistance: EtatPersistance;
  onModification: () => void;
}) {
  const { t, langue } = useLangue();
  const stockage = useStockage();
  const [occupe, setOccupe] = useState(false);
  const [message, setMessage] = useState<Message>();
  const [enAttente, setEnAttente] = useState<ImportEnAttente>();
  const champFichier = useRef<HTMLInputElement>(null);

  const dateLocale = langue === 'ro' ? 'ro-RO' : 'fr-FR';
  const derniere = props.derniereSauvegarde
    ? new Date(props.derniereSauvegarde).toLocaleString(dateLocale)
    : t('Jamais');

  async function exporter() {
    setOccupe(true);
    setMessage(undefined);
    try {
      const maintenant = new Date().toISOString();
      const fichier = await exporterSauvegarde(stockage, maintenant, __VERSION_APPLICATION__);
      telecharger(fichier.nom, fichier.texte);
      await confirmerExport(stockage, maintenant);
      setMessage({ ton: 'succes', texte: 'Sauvegarde exportée.' });
      props.onModification();
    } catch {
      setMessage({ ton: 'erreur', texte: 'Export impossible. Aucune donnée n’a été modifiée.' });
    } finally {
      setOccupe(false);
    }
  }

  async function analyser(evenement: ChangeEvent<HTMLInputElement>) {
    const fichier = evenement.target.files?.[0];
    evenement.target.value = '';
    if (!fichier) return;
    setOccupe(true);
    setMessage(undefined);
    try {
      const { contenu, resume } = await analyserSauvegarde(await lireTexte(fichier));
      setEnAttente({ contenu, ...resume });
    } catch (erreur) {
      const texte = erreur instanceof ErreurSauvegarde
        ? messagesErreur[erreur.code]
        : 'Import impossible. Aucune donnée n’a été modifiée.';
      setMessage({ ton: 'erreur', texte });
    } finally {
      setOccupe(false);
    }
  }

  async function remplacer() {
    if (!enAttente) return;
    setOccupe(true);
    try {
      await remplacerParSauvegarde(stockage, enAttente.contenu);
      setMessage({ ton: 'succes', texte: 'Données importées.' });
      props.onModification();
    } catch {
      setMessage({ ton: 'erreur', texte: 'Import impossible. Aucune donnée n’a été modifiée.' });
    } finally {
      setEnAttente(undefined);
      setOccupe(false);
    }
  }

  function annuler() {
    setEnAttente(undefined);
    setMessage({ ton: 'succes', texte: 'Import annulé. Aucune donnée n’a été modifiée.' });
  }

  return (
    <section className="carte" aria-labelledby="titre-sauvegarde">
      <h2 id="titre-sauvegarde">{t('Sauvegarde')}</h2>
      <p className="aide">
        {t('Les données restent sur cet appareil. Exportez une sauvegarde régulièrement.')}
      </p>
      <dl className="faits">
        <div><dt>{t('Dernière sauvegarde')}</dt><dd>{derniere}</dd></div>
        <div><dt>{t('Tableaux enregistrés')}</dt><dd>{props.dossiers}</dd></div>
        <div><dt>{t('Photos enregistrées')}</dt><dd>{props.photos}</dd></div>
        <div>
          <dt>{t('Protection des données')}</dt>
          <dd>{t(protections[props.persistance])}</dd>
        </div>
      </dl>

      {enAttente ? (
        <div className="confirmation" role="alertdialog" aria-labelledby="question-import">
          <p>
            {t('Fichier vérifié : {dossiers} tableau(x), {photos} photo(s).', {
              dossiers: enAttente.dossiers,
              photos: enAttente.photos,
            })}
          </p>
          <p id="question-import">
            <strong>
              {t('Remplacer les données de cet appareil par ce fichier ? '
                + 'Les données actuelles seront effacées.')}
            </strong>
          </p>
          <div className="actions">
            <button type="button" className="danger" disabled={occupe} onClick={remplacer}>
              {t('Remplacer')}
            </button>
            <button type="button" className="secondaire" disabled={occupe} onClick={annuler}>
              {t('Annuler')}
            </button>
          </div>
        </div>
      ) : (
        <div className="actions">
          <button type="button" className="principal" disabled={occupe} onClick={exporter}>
            {t('Exporter une sauvegarde')}
          </button>
          <button
            type="button"
            className="secondaire"
            disabled={occupe}
            onClick={() => champFichier.current?.click()}
          >
            {t('Importer une sauvegarde')}
          </button>
          <input
            ref={champFichier}
            type="file"
            accept={EXTENSION + ',application/json'}
            hidden
            onChange={analyser}
          />
        </div>
      )}

      {message && (
        <p
          className={'message ' + message.ton}
          role={message.ton === 'erreur' ? 'alert' : 'status'}
        >
          {t(message.texte)}
        </p>
      )}
    </section>
  );
}
