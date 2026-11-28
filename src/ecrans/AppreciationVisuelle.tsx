import { useRef, useState } from 'react';
import { libelleVisuel, valeursVisuel, visuelAMarquer } from '../dossiers/visuel';
import type { ValeurVisuel } from '../dossiers/visuel';
import { useLangue } from '../langue/LangueContexte';
import { IconeCoche, IconeSuivant } from './icones';

/**
 * Étape Visuel : appréciation globale facultative. Le choix n'est enregistré
 * qu'au moment de continuer, comme dans l'ancienne version.
 */
export function AppreciationVisuelle(props: {
  valeur?: ValeurVisuel;
  verrouille?: boolean;
  enregistrer: (valeur: ValeurVisuel) => Promise<boolean>;
  continuer: () => void;
}) {
  const { t } = useLangue();
  const [brouillon, setBrouillon] = useState<ValeurVisuel>();
  const [erreur, setErreur] = useState(false);
  const [occupe, setOccupe] = useState(false);
  const enCours = useRef(false);
  const choix = brouillon ?? props.valeur;
  const modifie = brouillon !== undefined && brouillon !== props.valeur;
  const description = t('Aspect général : propreté et rangement des câbles.');

  async function continuer() {
    if (enCours.current) return;
    enCours.current = true;
    if (modifie) {
      setOccupe(true);
      setErreur(false);
      const reussi = await props.enregistrer(brouillon);
      setOccupe(false);
      if (!reussi) {
        setErreur(true);
        enCours.current = false;
        return;
      }
    }
    enCours.current = false;
    props.continuer();
  }

  const etat = modifie
    ? 'Appréciation non enregistrée'
    : props.valeur
      ? 'Appréciation enregistrée'
      : 'Aucune appréciation renseignée';

  return (
    <>
      <section className="carte point" aria-labelledby="titre-visuel">
        <h2 id="titre-visuel">{t('Vérification visuelle')}</h2>
        <p>{description}</p>
        <p className="aide">
          {t('Appréciation globale, indépendante des contrôles techniques et de la notation.')}
        </p>
        <div className="choix-visuel" role="group" aria-label={description}>
          {valeursVisuel.map(valeur => (
            <button
              key={valeur}
              type="button"
              className="choix"
              data-safran={visuelAMarquer(valeur)}
              aria-pressed={choix === valeur}
              disabled={occupe || props.verrouille}
              onClick={() => {
                setBrouillon(valeur);
                setErreur(false);
              }}
            >
              {t(libelleVisuel[valeur])}
              {choix === valeur && <IconeCoche />}
            </button>
          ))}
        </div>
        <p className="aide" role="status">{occupe ? t('Enregistrement…') : t(etat)}</p>
        {erreur && (
          <p className="message erreur" role="alert">
            {t('Enregistrement impossible. Votre saisie est conservée.')}
          </p>
        )}
      </section>
      <button type="button" className="principal grand" disabled={occupe} onClick={continuer}>
        {t('Continuer vers le matériel')}
        <IconeSuivant />
      </button>
    </>
  );
}
