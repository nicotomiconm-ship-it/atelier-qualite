import type { ReactNode } from 'react';
import { useLangue } from '../langue/LangueContexte';

/** Texte d'avertissement replié derrière un petit « i » ; on le déplie en le touchant. */
export function Info(props: { children: ReactNode }) {
  const { t } = useLangue();
  return (
    <details className="info">
      <summary>
        <span className="pastille-i" aria-hidden="true">i</span>
        {t('À savoir')}
      </summary>
      <div className="aide">{props.children}</div>
    </details>
  );
}
