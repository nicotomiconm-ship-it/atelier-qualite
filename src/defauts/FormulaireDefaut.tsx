import { useRef, useState, type FormEvent } from 'react';
import type { IdPoint } from '../controle/programme';
import { enregistrerConstat } from '../dossiers/depot';
import type { Dossier } from '../dossiers/modele';
import { useLangue } from '../langue/LangueContexte';
import { niveauxGravite, type Gravite } from '../notation/notation';
import type { PhotoPreparee } from '../photos/compression';
import { ChoixPhoto } from '../photos/ChoixPhoto';
import { useStockage } from '../stockage/StockageContexte';
import { IconeCoche } from '../ecrans/icones';
import { categories, conseilGravite, exemplesGravite, typesDefaut } from './catalogue';
import {
  ErreurDefaut,
  libelleZone,
  typeParDefaut,
  zonesConcernees,
  type CodeErreurDefaut,
  type ZoneConcernee,
} from './journal';

export const messagesDefaut: Record<CodeErreurDefaut | 'enregistrement', string> = {
  'description-manquante': 'Décrivez le défaut et choisissez sa gravité.',
  'gravite-manquante': 'Décrivez le défaut et choisissez sa gravité.',
  'categorie-invalide': 'Catégorie inconnue.',
  'type-invalide': 'Type de défaut inconnu.',
  'zone-manquante': 'Choisissez la zone concernée.',
  'zone-interdite': 'Zone séparée indisponible pour ce tableau.',
  'point-inconnu': 'Enregistrement impossible. Votre saisie est conservée.',
  'defaut-existant': 'Enregistrement impossible. Votre saisie est conservée.',
  'defaut-inconnu': 'Défaut introuvable.',
  'correction-perimee': 'La correction a changé : rouvrez le défaut avant de valider.',
  'motif-comptage': 'Justifiez la modification du comptage.',
  'texte-trop-long': 'Texte trop long : 4 000 caractères au maximum.',
  'journal-plein': 'La limite du journal est atteinte. Aucune donnée n’a été effacée.',
  enregistrement: 'Enregistrement impossible. Votre saisie est conservée.',
};

/** Gravité conseillée pour le type choisi (texte seul) et exemples par niveau. */
function ConseilGravite(props: { type: string }) {
  const { t } = useLangue();
  const conseil = conseilGravite(props.type);
  return (
    <div className="conseil-gravite">
      {conseil && (
        <p className="aide">
          {t('Conseillée pour ce type :')} <strong>{t(conseil)}</strong>
        </p>
      )}
      <details className="aide-gravite">
        <summary>{t('Aide')}</summary>
        <dl>
          {niveauxGravite.map(niveau => (
            <div key={niveau}>
              <dt>{t(niveau)}</dt>
              <dd>{t(exemplesGravite[niveau])}</dd>
            </div>
          ))}
        </dl>
      </details>
    </div>
  );
}

export function FormulaireDefaut(props: {
  dossier: Dossier;
  pointId?: IdPoint;
  titrePoint?: string;
  annuler: () => void;
  enregistre: (dossier: Dossier) => void;
}) {
  const { t } = useLangue();
  const stockage = useStockage();
  const { dossier, pointId } = props;
  const propose = typeParDefaut(pointId);
  const [description, setDescription] = useState('');
  const [gravite, setGravite] = useState<Gravite>();
  const [bloquant, setBloquant] = useState(false);
  const [categorie, setCategorie] = useState<string>(propose.category);
  const [type, setType] = useState<string>(propose.defectType);
  const [zone, setZone] = useState<ZoneConcernee>();
  const [photo, setPhoto] = useState<PhotoPreparee>();
  const [photoEnCours, setPhotoEnCours] = useState(false);
  const [erreur, setErreur] = useState<keyof typeof messagesDefaut>();
  const [occupe, setOccupe] = useState(false);
  const verrou = useRef(false);
  const separe = dossier.realisation === 'separe';

  async function enregistrer(evenement: FormEvent) {
    evenement.preventDefault();
    if (verrou.current || photoEnCours) return;
    if (!description.trim() || !gravite) {
      setErreur('description-manquante');
      return;
    }
    verrou.current = true;
    setOccupe(true);
    setErreur(undefined);
    try {
      const suivant = await enregistrerConstat(stockage, dossier.id, {
        description,
        severity: gravite,
        blocking: bloquant,
        category: categorie,
        defectType: type,
        ...(zone ? { affectedZone: zone } : {}),
        ...(pointId ? { pointId } : {}),
      }, photo);
      props.enregistre(suivant);
    } catch (probleme) {
      setErreur(probleme instanceof ErreurDefaut ? probleme.code : 'enregistrement');
    } finally {
      verrou.current = false;
      setOccupe(false);
    }
  }

  return (
    <form className="carte formulaire" onSubmit={enregistrer} noValidate>
      <h2>{t('Nouveau défaut')}</h2>
      {props.titrePoint && <p className="aide">{props.titrePoint}</p>}
      <fieldset disabled={occupe}>
        <label className="champ">
          <span>{t('Défaut constaté')} · {t('obligatoire')}</span>
          <textarea
            required
            rows={3}
            maxLength={4000}
            autoFocus
            value={description}
            onChange={e => setDescription(e.target.value)}
          />
        </label>

        <fieldset className="groupe">
          <legend>{t('Gravité')} · {t('obligatoire')}</legend>
          <div className="choix-resultat">
            {niveauxGravite.map(niveau => (
              <button
                key={niveau}
                type="button"
                className="choix"
                data-gravite={niveau}
                aria-pressed={gravite === niveau}
                onClick={() => setGravite(niveau)}
              >
                {t(niveau)}
                {gravite === niveau && <IconeCoche />}
              </button>
            ))}
          </div>
          <ConseilGravite type={type} />
        </fieldset>

        <label className="case">
          <input
            type="checkbox"
            checked={gravite === 'Critique' || bloquant}
            disabled={gravite === 'Critique'}
            onChange={e => setBloquant(e.target.checked)}
          />
          <span>{t('Défaut bloquant')}</span>
        </label>
        {gravite === 'Critique' && (
          <p className="aide">{t('Un défaut Critique est toujours bloquant.')}</p>
        )}

        {separe ? (
          <label className="champ">
            <span>{t('Zone concernée')} · {t('obligatoire')}</span>
            <select
              required
              value={zone ?? ''}
              onChange={e => setZone(e.target.value as ZoneConcernee)}
            >
              <option value="" disabled>{t('Sélectionner la zone')}</option>
              {zonesConcernees.map(z => <option key={z} value={z}>{t(libelleZone[z])}</option>)}
            </select>
          </label>
        ) : null}
        {/* La ligne « Salarié proposé » reviendra avec la partie responsable ;
            l'attribution proposée est toujours enregistrée. */}

        <details className="details-type">
          <summary>{t('Préciser la catégorie et le type')}</summary>
          <label className="champ">
            <span>{t('Catégorie')}</span>
            <select value={categorie} onChange={e => setCategorie(e.target.value)}>
              {categories.map(c => <option key={c} value={c}>{t(c)}</option>)}
            </select>
          </label>
          <label className="champ">
            <span>{t('Type de défaut')}</span>
            <select value={type} onChange={e => setType(e.target.value)}>
              {typesDefaut.map(d => <option key={d} value={d}>{t(d)}</option>)}
            </select>
          </label>
        </details>

        <ChoixPhoto photo={photo} changer={setPhoto} occupe={setPhotoEnCours} />

        {erreur && <p className="message erreur" role="alert">{t(messagesDefaut[erreur])}</p>}
        <div className="actions">
          <button type="button" className="secondaire" onClick={props.annuler}>
            {t('Annuler')}
          </button>
          <button type="submit" className="principal" disabled={photoEnCours}>
            {occupe ? t('Enregistrement…') : t('Enregistrer le défaut')}
          </button>
        </div>
      </fieldset>
    </form>
  );
}
