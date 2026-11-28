import { useLangue } from '../langue/LangueContexte';
import type { Langue } from '../langue/traduire';
import { IconeRetour } from './icones';

const langues: { code: Langue; libelle: string }[] = [
  { code: 'fr', libelle: 'FR' },
  { code: 'ro', libelle: 'RO' },
];

function Logo() {
  // Bouclier avec coche, dessiné ici pour éviter une bibliothèque d'icônes.
  return (
    <span className="logo" aria-hidden="true">
      <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor"
        strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 3 5 6v5c0 4.4 3 8.3 7 9.5 4-1.2 7-5.1 7-9.5V6z" />
        <path d="m9 12 2 2 4-4" />
      </svg>
    </span>
  );
}

export function EnTete(props: {
  titre: string;
  /** Texte déjà traduit sous le titre (ex. projet et réalisateur). */
  reference?: string;
  retour?: { libelle: string; action: () => void };
}) {
  const { langue, changerLangue, t } = useLangue();
  const accueil = !props.retour;
  return (
    <header className="bandeau" data-accueil={accueil}>
      <div className="barre">
        <div className="marque">
          <Logo />
          <strong>Atelier Qualité</strong>
        </div>
        <div className="choix-langue" role="group" aria-label={t('Choisir la langue')}>
          {langues.map(({ code, libelle }) => (
            <button
              key={code}
              type="button"
              lang={code}
              aria-pressed={langue === code}
              onClick={() => changerLangue(code)}
            >
              {libelle}
            </button>
          ))}
        </div>
      </div>
      <div className="titre-page">
        {props.retour && (
          <button type="button" className="retour" onClick={props.retour.action}>
            <IconeRetour />
            <span>{props.retour.libelle}</span>
          </button>
        )}
        <h1>{props.titre}</h1>
        {props.reference && <p className="reference">{props.reference}</p>}
      </div>
    </header>
  );
}
