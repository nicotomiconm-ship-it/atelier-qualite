import { useCallback, useEffect, useState } from 'react';
import { ajouterTableauFictif } from '../essai/donneesEssai';
import { useLangue } from '../langue/LangueContexte';
import { SauvegardePanneau } from '../sauvegarde/SauvegardePanneau';
import type { EtatPersistance } from '../stockage/persistance';
import { lireDerniereSauvegarde } from '../stockage/reglages';
import { useStockage } from '../stockage/StockageContexte';
import { EnTete } from './EnTete';

interface Resume {
  dossiers: number;
  photos: number;
  derniereSauvegarde?: string;
}

export function Accueil(props: { persistance: EtatPersistance }) {
  const { t } = useLangue();
  const stockage = useStockage();
  const [resume, setResume] = useState<Resume>();
  // Le message est gardé en français et traduit à l'affichage.
  const [messageEssai, setMessageEssai] = useState('');

  const actualiser = useCallback(async () => {
    const contenu = await stockage.toutLire();
    setResume({
      dossiers: contenu.dossiers.length,
      photos: contenu.photos.length,
      derniereSauvegarde: await lireDerniereSauvegarde(stockage),
    });
  }, [stockage]);

  useEffect(() => {
    void actualiser();
  }, [actualiser]);

  async function ajouterEssai() {
    try {
      await ajouterTableauFictif(stockage);
      setMessageEssai('Tableau fictif ajouté.');
      await actualiser();
    } catch {
      setMessageEssai('Ajout impossible.');
    }
  }

  return (
    <>
      <EnTete titre={t('Mes vérifications')} />
      <main className="contenu">
        <section className="carte vide">
          <p><strong>{t('Aucune vérification pour l’instant.')}</strong></p>
          <p className="aide">{t('La création des tableaux arrive à l’étape suivante.')}</p>
        </section>

        {resume ? (
          <SauvegardePanneau
            dossiers={resume.dossiers}
            photos={resume.photos}
            derniereSauvegarde={resume.derniereSauvegarde}
            persistance={props.persistance}
            onModification={() => void actualiser()}
          />
        ) : (
          <p className="aide">{t('Chargement…')}</p>
        )}

        <section className="carte essai" aria-labelledby="titre-essai">
          <h2 id="titre-essai">{t('Données d’essai')}</h2>
          <p className="aide">
            {t('Pour essayer la sauvegarde. Ce bouton disparaîtra à l’étape 2.')}
          </p>
          <button type="button" className="secondaire" onClick={ajouterEssai}>
            {t('Ajouter un tableau fictif')}
          </button>
          {messageEssai && <p className="message" role="status">{t(messageEssai)}</p>}
        </section>

        <p className="version">{t('Version')} {__VERSION_APPLICATION__}</p>
      </main>
    </>
  );
}
