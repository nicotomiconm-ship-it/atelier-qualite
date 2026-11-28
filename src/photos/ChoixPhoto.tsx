import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { useLangue } from '../langue/LangueContexte';
import { ErreurPhoto, preparerPhoto, type PhotoPreparee } from './compression';

const messages = {
  illisible: 'Cette image ne peut pas être lue. Essayez une autre photo.',
  'trop-lourde': 'Photo trop lourde même réduite. Essayez une autre photo.',
};

/** Photo facultative : prise avec l'appareil photo ou choisie dans la galerie. */
export function ChoixPhoto(props: {
  photo?: PhotoPreparee;
  changer: (photo?: PhotoPreparee) => void;
  occupe: (enCours: boolean) => void;
}) {
  const { t } = useLangue();
  const camera = useRef<HTMLInputElement>(null);
  const galerie = useRef<HTMLInputElement>(null);
  const [traitement, setTraitement] = useState(false);
  const [erreur, setErreur] = useState<keyof typeof messages>();
  const [apercu, setApercu] = useState<string>();
  const { photo } = props;

  useEffect(() => {
    if (!photo) {
      setApercu(undefined);
      return;
    }
    const adresse = URL.createObjectURL(new Blob([photo.octets], { type: photo.type }));
    setApercu(adresse);
    return () => URL.revokeObjectURL(adresse);
  }, [photo]);

  async function choisir(evenement: ChangeEvent<HTMLInputElement>) {
    const fichier = evenement.target.files?.[0];
    evenement.target.value = '';
    if (!fichier) return;
    setTraitement(true);
    props.occupe(true);
    setErreur(undefined);
    try {
      props.changer(await preparerPhoto(fichier));
    } catch (probleme) {
      setErreur(probleme instanceof ErreurPhoto ? probleme.code : 'illisible');
    } finally {
      setTraitement(false);
      props.occupe(false);
    }
  }

  return (
    <div className="choix-photo">
      <span className="libelle-photo">
        {t('Photo')} · <small>{t('facultative')}</small>
      </span>
      {apercu ? (
        <figure>
          <img src={apercu} alt={t('Photo jointe')} />
          <button type="button" className="secondaire" onClick={() => props.changer(undefined)}>
            {t('Retirer la photo')}
          </button>
        </figure>
      ) : (
        <div className="actions">
          <button
            type="button"
            className="secondaire"
            disabled={traitement}
            onClick={() => camera.current?.click()}
          >
            {t('Prendre une photo')}
          </button>
          <button
            type="button"
            className="secondaire"
            disabled={traitement}
            onClick={() => galerie.current?.click()}
          >
            {t('Choisir une photo')}
          </button>
        </div>
      )}
      <input
        ref={camera}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={choisir}
      />
      <input ref={galerie} type="file" accept="image/*" hidden onChange={choisir} />
      {traitement && <p className="aide" role="status">{t('Préparation de la photo…')}</p>}
      {erreur && <p className="message erreur" role="alert">{t(messages[erreur])}</p>}
    </div>
  );
}
