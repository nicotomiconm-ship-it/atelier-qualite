// Installation hors ligne et annonce des nouvelles versions.
import { useEffect, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';
import { useLangue } from '../langue/LangueContexte';

type Etat = 'rien' | 'hors-ligne-pret' | 'nouvelle-version';

export function MiseAJour() {
  const { t } = useLangue();
  const [etat, setEtat] = useState<Etat>('rien');
  const [actualiser, setActualiser] = useState<() => void>();

  useEffect(() => {
    // Le service worker n'existe que dans la version construite.
    if (import.meta.env.DEV) return;
    const mettreAJour = registerSW({
      onNeedRefresh: () => setEtat('nouvelle-version'),
      onOfflineReady: () => setEtat('hors-ligne-pret'),
    });
    setActualiser(() => () => void mettreAJour(true));
  }, []);

  if (etat === 'nouvelle-version') {
    return (
      <div className="annonce" role="status">
        <span>{t('Nouvelle version disponible.')}</span>
        <button type="button" className="principal" onClick={actualiser}>
          {t('Mettre à jour')}
        </button>
      </div>
    );
  }
  if (etat === 'hors-ligne-pret') {
    return (
      <div className="annonce" role="status">
        <span>{t('Prête pour une utilisation hors ligne.')}</span>
      </div>
    );
  }
  return null;
}
