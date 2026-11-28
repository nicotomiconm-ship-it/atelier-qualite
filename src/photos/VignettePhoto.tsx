import { useEffect, useRef, useState } from 'react';
import { useLangue } from '../langue/LangueContexte';
import { useStockage } from '../stockage/StockageContexte';

/** Petite image lue dans le stockage ; un appui l'ouvre en plein écran. */
export function VignettePhoto(props: { id: string; legende: string }) {
  const { t } = useLangue();
  const stockage = useStockage();
  const [adresse, setAdresse] = useState<string>();
  const [absente, setAbsente] = useState(false);
  const fenetre = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    let active = true;
    let creee: string | undefined;
    stockage
      .lirePhoto(props.id)
      .then(photo => {
        if (!active) return;
        if (!photo) {
          setAbsente(true);
          return;
        }
        creee = URL.createObjectURL(new Blob([photo.octets], { type: photo.type }));
        setAdresse(creee);
      })
      .catch(() => setAbsente(true));
    return () => {
      active = false;
      if (creee) URL.revokeObjectURL(creee);
    };
  }, [stockage, props.id]);

  if (absente) return <span className="aide">{t('Photo indisponible')}</span>;
  if (!adresse) return null;
  return (
    <figure className="vignette">
      <button
        type="button"
        aria-label={t('Agrandir la photo') + ' · ' + props.legende}
        onClick={() => fenetre.current?.showModal()}
      >
        <img src={adresse} alt={props.legende} />
      </button>
      <figcaption>{props.legende}</figcaption>
      <dialog
        ref={fenetre}
        className="photo-plein-ecran"
        aria-label={props.legende}
        onClick={evenement => {
          // Un appui en dehors de l'image ferme aussi la photo.
          if (evenement.target === evenement.currentTarget) fenetre.current?.close();
        }}
      >
        <img src={adresse} alt={props.legende} />
        <p>{props.legende}</p>
        <button type="button" className="principal grand" onClick={() => fenetre.current?.close()}>
          {t('Fermer')}
        </button>
      </dialog>
    </figure>
  );
}
