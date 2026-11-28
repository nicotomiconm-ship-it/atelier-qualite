import type { Dossier } from '../dossiers/modele';
import { useLangue } from '../langue/LangueContexte';
import { IconePlus } from '../ecrans/icones';
import { CarteDefaut } from './CarteDefaut';
import { totauxDefauts } from './comptage';
import { fichesActuelles } from './journal';

const TEXTE_TOTAUX =
  '{fiches} fiche(s) · {erreurs} défaut(s) technique(s) · {elements} élément(s) concerné(s)';

export function SectionDefauts(props: {
  dossier: Dossier;
  verrouille: boolean;
  ajouter: () => void;
  modifie: (dossier: Dossier) => void;
}) {
  const { t } = useLangue();
  const fiches = fichesActuelles(props.dossier.defauts);
  const totaux = totauxDefauts(fiches.map(f => f.fiche));

  return (
    <section className="section-defauts" aria-labelledby="titre-defauts">
      <div className="carte">
        <h2 id="titre-defauts">{t('Défauts')}</h2>
        <p>
          {t(TEXTE_TOTAUX, {
            fiches: totaux.sheets,
            erreurs: totaux.technicalErrors,
            elements: totaux.affected,
          })}
        </p>
        <p className="aide">
          {t('Une fiche distingue les erreurs des éléments touchés. Valider conforme concerne '
            + 'la correction du défaut uniquement et n’autorise ni la mise sous tension ni '
            + 'la livraison.')}
        </p>
        {!props.verrouille && (
          <button type="button" className="secondaire grand" onClick={props.ajouter}>
            <IconePlus />
            {t('Ajouter un défaut')}
          </button>
        )}
      </div>
      {fiches.length === 0 && <p className="aide">{t('Aucun défaut enregistré.')}</p>}
      {fiches.map(dernier => (
        <CarteDefaut
          key={dernier.defautId}
          dossier={props.dossier}
          dernier={dernier}
          verrouille={props.verrouille}
          modifie={props.modifie}
        />
      ))}
    </section>
  );
}
