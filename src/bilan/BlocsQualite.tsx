import { useLangue } from '../langue/LangueContexte';
import {
  AIDE_ARRIVEE,
  COLONNES_PROFIL,
  lignesArrivee,
  lignesConformite,
  lignesProfil,
  MENTION_PROVISOIRE,
  TITRE_ARRIVEE,
  TITRE_CONFORMITE,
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

/** Profil de gravité : une ligne par gravité, du plus grave au moins grave, puis le total. */
export function TableauProfil(props: { blocs: BlocsQualite; className: string }) {
  const { t } = useLangue();
  const lignes = lignesProfil(props.blocs.premier);
  return (
    <table className={props.className}>
      <thead>
        <tr>{COLONNES_PROFIL.map(colonne => <th key={colonne}>{t(colonne)}</th>)}</tr>
      </thead>
      <tbody>
        {lignes.map(([gravite, defauts, erreurs]) => (
          <tr key={gravite} data-gravite={gravite} data-vide={defauts === 0}>
            <th>{t(gravite)}</th>
            <td>{defauts}</td>
            <td>{erreurs}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Les deux blocs du bilan : le profil figé au premier contrôle, puis l'état actuel. */
export function BlocsQualiteVue(props: { blocs: BlocsQualite }) {
  const { t } = useLangue();
  const { premier, conformite } = props.blocs;
  return (
    <>
      <div className="bloc-qualite" data-etat={premier.etat}>
        <h3>{t(TITRE_ARRIVEE)}</h3>
        {premier.etat === 'provisoire' && (
          <p className="mention-provisoire">{t(MENTION_PROVISOIRE)}</p>
        )}
        <TableauProfil blocs={props.blocs} className="profil-gravite" />
        <Faits lignes={lignesArrivee(premier)} />
        <p className="aide">{t(AIDE_ARRIVEE)}</p>
      </div>
      <div className="bloc-qualite">
        <h3>{t(TITRE_CONFORMITE)}</h3>
        <Faits lignes={lignesConformite(conformite, t)} />
      </div>
    </>
  );
}
