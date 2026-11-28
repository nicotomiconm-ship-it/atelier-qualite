import { useEffect, useState } from 'react';
import { useLangue } from '../langue/LangueContexte';
import { useStockage } from '../stockage/StockageContexte';

/** Petite image lue dans le stockage ; un appui l'ouvre en grand. */
export function VignettePhoto(props: { id: string; legende: string }) {
  const { t } = useLangue();
  const stockage = useStockage();
  const [adresse, setAdresse] = useState<string>();
  const [absente, setAbsente] = useState(false);
  const [grande, setGrande] = useState(false);

  useEffect(() => {
    let active = true;
    let creee: string | undefined;
    void stockage.lirePhoto(props.id).then(photo => {
      if (!active) return;
      if (!photo) {
        setAbsente(true);
        return;
      }
      creee = URL.createObjectURL(new Blob([photo.octets], { type: photo.type }));
      setAdresse(creee);
    });
    return () => {
      active = false;
      if (creee) URL.revokeObjectURL(creee);
    };
  }, [stockage, props.id]);

  if (absente) return <span className="aide">{t('Photo indisponible')}</span>;
  if (!adresse) return null;
  return (
    <figure className="vignette" data-grande={grande}>
      <button type="button" onClick={() => setGrande(!grande)} aria-expanded={grande}>
        <img src={adresse} alt={props.legende} />
      </button>
      <figcaption>{props.legende}</figcaption>
    </figure>
  );
}
