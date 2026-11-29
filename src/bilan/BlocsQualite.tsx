import { useLangue } from '../langue/LangueContexte';
import {
  AIDE_QUALITE,
  libelleNote,
  lignesConformite,
  lignesQualite,
  texteNote,
  TITRE_CONFORMITE,
  TITRE_QUALITE,
  type BlocsQualite,
  type Ligne,
} from './lignes-qualite';

function Faits(props: { lignes: Ligne[] }) {
  const { t } = useLangue();
  return (
    <dl className="faits">
      {props.lignes.map(([libelle, valeur]) => (
        <div key={libelle}><dt>{t(libelle)}</dt><dd>{valeur}</dd></div>
      ))}
    </dl>
  );
}

/** Les deux blocs du bilan : la note figée au premier contrôle, puis l'état actuel. */
export function BlocsQualiteVue(props: { blocs: BlocsQualite }) {
  const { t } = useLangue();
  const { premier, conformite } = props.blocs;
  return (
    <>
      <div className="bloc-qualite" data-etat={premier.etat}>
        <h3>{t(TITRE_QUALITE)}</h3>
        <p className="note-tableau">
          <span className="note-libelle">{t(libelleNote(premier))}</span>
          <strong className="note-valeur">{texteNote(premier)}</strong>
        </p>
        <Faits lignes={lignesQualite(premier)} />
        <p className="aide">{t(AIDE_QUALITE)}</p>
      </div>
      <div className="bloc-qualite">
        <h3>{t(TITRE_CONFORMITE)}</h3>
        <Faits lignes={lignesConformite(conformite, t)} />
      </div>
    </>
  );
}
