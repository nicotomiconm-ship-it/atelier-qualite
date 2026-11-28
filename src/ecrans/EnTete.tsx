import { useLangue } from '../langue/LangueContexte';
import type { Langue } from '../langue/traduire';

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

export function EnTete(props: { titre: string }) {
  const { langue, changerLangue, t } = useLangue();
  return (
    <header className="bandeau">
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
        <h1>{props.titre}</h1>
      </div>
    </header>
  );
}
