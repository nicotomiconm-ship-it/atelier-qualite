import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { useLangue } from '../langue/LangueContexte';
import type { EtatPersistance } from '../stockage/persistance';
import { useStockage } from '../stockage/StockageContexte';
import type { ContenuComplet } from '../stockage/types';
import { lireTexte, partager, peutPartager, telecharger } from './fichiers';
import { ErreurSauvegarde, type CodeErreurSauvegarde } from './format';
import { fusionnerSauvegarde, planifierFusion } from './fusion';
import { adresseFichierRecu, recupererFichierRecu } from './reception';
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
type ImportEnAttente = {
  contenu: ContenuComplet;
  dossiers: number;
  photos: number;
  /** Tableaux que « Ajouter » apporterait ; les autres sont déjà là. */
  nouveaux: number;
  dejaPresents: number;
};
/** Fichier préparé : l'utilisateur choisit ensuite de l'enregistrer ou de le partager. */
type ExportPret = { nom: string; texte: string; le: string; partageable: boolean };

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
  const [pret, setPret] = useState<ExportPret>();
  const champFichier = useRef<HTMLInputElement>(null);
  const panneau = useRef<HTMLElement>(null);
  const [recu, setRecu] = useState<string>();

  // Sauvegarde reçue par « Partager » sur Android : analysée comme un import.
  useEffect(() => {
    const adresse = adresseFichierRecu(location.origin, import.meta.env.BASE_URL);
    recupererFichierRecu(adresse)
      .then(fichier => {
        if (!fichier) return;
        setRecu(fichier.name);
        panneau.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return analyserFichier(fichier);
      })
      .catch(() => undefined);
    // Une seule fois, à l'ouverture de l'écran.
  }, []);

  const dateLocale = langue === 'ro' ? 'ro-RO' : 'fr-FR';
  const derniere = props.derniereSauvegarde
    ? new Date(props.derniereSauvegarde).toLocaleString(dateLocale)
    : t('Jamais');

  /**
   * Étape 1 : prépare le fichier (calcul de l'empreinte). Le téléchargement et
   * le partage se font ensuite par un second appui, comme l'exige le téléphone.
   */
  async function exporter() {
    setOccupe(true);
    setMessage(undefined);
    try {
      const le = new Date().toISOString();
      const fichier = await exporterSauvegarde(stockage, le, __VERSION_APPLICATION__);
      setPret({ ...fichier, le, partageable: peutPartager(fichier.nom, fichier.texte) });
    } catch {
      setMessage({ ton: 'erreur', texte: 'Export impossible. Aucune donnée n’a été modifiée.' });
    } finally {
      setOccupe(false);
    }
  }

  async function terminerExport(texte: string) {
    if (!pret) return;
    await confirmerExport(stockage, pret.le);
    setPret(undefined);
    setMessage({ ton: 'succes', texte });
    props.onModification();
  }

  async function enregistrerFichier() {
    if (!pret) return;
    try {
      telecharger(pret.nom, pret.texte);
      await terminerExport('Sauvegarde enregistrée dans les téléchargements.');
    } catch {
      setMessage({ ton: 'erreur', texte: 'Export impossible. Aucune donnée n’a été modifiée.' });
    }
  }

  async function partagerFichier() {
    if (!pret) return;
    try {
      if ((await partager(pret.nom, pret.texte)) === 'partage') {
        await terminerExport('Sauvegarde partagée.');
      }
    } catch {
      const texte = 'Partage impossible. Essayez « Enregistrer le fichier ».';
      setMessage({ ton: 'erreur', texte });
    }
  }

  async function analyser(evenement: ChangeEvent<HTMLInputElement>) {
    const fichier = evenement.target.files?.[0];
    evenement.target.value = '';
    setRecu(undefined);
    if (fichier) await analyserFichier(fichier);
  }

  async function analyserFichier(fichier: File) {
    setOccupe(true);
    setMessage(undefined);
    try {
      const { contenu, resume } = await analyserSauvegarde(await lireTexte(fichier));
      const plan = planifierFusion(await stockage.toutLire(), contenu);
      setEnAttente({
        contenu,
        ...resume,
        nouveaux: plan.ajoutes.length,
        dejaPresents: plan.ignores.length,
      });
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

  async function ajouterAbsents() {
    if (!enAttente) return;
    setOccupe(true);
    try {
      const plan = await fusionnerSauvegarde(stockage, enAttente.contenu);
      setMessage({
        ton: 'succes',
        texte: plan.ignores.length
          ? 'Tableaux ajoutés. Les tableaux déjà présents n’ont pas été modifiés.'
          : 'Tableaux ajoutés.',
      });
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
    <section ref={panneau} className="carte" aria-labelledby="titre-sauvegarde">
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
          {recu && (
            <p>
              {t('Fichier reçu par partage :')} <strong className="nom-fichier">{recu}</strong>
            </p>
          )}
          <p>
            {t('Fichier vérifié : {dossiers} tableau(x), {photos} photo(s).', {
              dossiers: enAttente.dossiers,
              photos: enAttente.photos,
            })}
          </p>
          <p id="question-import">
            {t('{nouveaux} tableau(x) absent(s) de cet appareil, {presents} déjà présent(s).', {
              nouveaux: enAttente.nouveaux,
              presents: enAttente.dejaPresents,
            })}
          </p>
          <div className="actions">
            <button
              type="button"
              className="principal"
              disabled={occupe || enAttente.nouveaux === 0}
              onClick={ajouterAbsents}
            >
              {t('Ajouter les tableaux absents')}
            </button>
          </div>
          <p className="aide">
            {t('Pour le partage entre collègues : '
              + 'les tableaux déjà présents ne sont pas modifiés.')}
          </p>
          <details className="details-type">
            <summary>{t('Restaurer : remplacer toutes les données')}</summary>
            <p>
              <strong>
                {t('Remplacer les données de cet appareil par ce fichier ? '
                  + 'Les données actuelles seront effacées.')}
              </strong>
            </p>
            <button type="button" className="danger" disabled={occupe} onClick={remplacer}>
              {t('Remplacer')}
            </button>
          </details>
          <div className="actions">
            <button type="button" className="secondaire" disabled={occupe} onClick={annuler}>
              {t('Annuler')}
            </button>
          </div>
        </div>
      ) : pret ? (
        <div className="confirmation" role="status">
          <p>
            {t('Sauvegarde prête :')} <strong className="nom-fichier">{pret.nom}</strong>
          </p>
          <div className="actions">
            <button type="button" className="principal" onClick={enregistrerFichier}>
              {t('Enregistrer le fichier')}
            </button>
            {pret.partageable && (
              <button type="button" className="secondaire" onClick={partagerFichier}>
                {t('Partager…')}
              </button>
            )}
            <button type="button" className="secondaire" onClick={() => setPret(undefined)}>
              {t('Annuler')}
            </button>
          </div>
          {pret.partageable && (
            <p className="aide">
              {t('Partager permet de l’envoyer vers Drive, un e-mail ou une messagerie.')}
            </p>
          )}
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
          {/* Pas de filtre de type : certains téléphones griseraient le fichier.
              Son contenu est vérifié entièrement avant tout import. */}
          <input
            ref={champFichier}
            type="file"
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
