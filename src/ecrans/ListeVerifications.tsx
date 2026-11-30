import { useCallback, useEffect, useState } from 'react';
import type { Navigation } from '../application/navigation';
import { statutVerification } from '../bilan/bilan';
import { compterControles, libelleStatut } from '../controle/progression';
import { totauxDefauts } from '../defauts/comptage';
import { fichesActuelles } from '../defauts/journal';
import { texteProgression } from '../controle/progression';
import { listerDossiers } from '../dossiers/depot';
import { donneesBilan, nomDossier, type Dossier } from '../dossiers/modele';
import { useLangue } from '../langue/LangueContexte';
import { pluriels } from '../langue/pluriels';
import { messageRappel, motifRappel } from '../sauvegarde/rappel';
import { SauvegardePanneau } from '../sauvegarde/SauvegardePanneau';
import type { EtatPersistance } from '../stockage/persistance';
import { lireDerniereSauvegarde } from '../stockage/reglages';
import { useStockage } from '../stockage/StockageContexte';
import { EnTete } from './EnTete';
import { IconePlus } from './icones';

interface Etat {
  dossiers: Dossier[];
  photos: number;
  derniereSauvegarde?: string;
}

function LigneDossier(props: { dossier: Dossier; ouvrir: () => void }) {
  const { t, tp, langue } = useLangue();
  const { dossier } = props;
  const avancement = compterControles(dossier.resultats);
  const statut = statutVerification(donneesBilan(dossier));
  const fiches = fichesActuelles(dossier.defauts);
  const erreurs = totauxDefauts(fiches.map(f => f.fiche)).technicalErrors;
  return (
    <li>
      <button type="button" className="ligne-dossier" onClick={props.ouvrir}>
        <span className="ligne-haut">
          <strong>{nomDossier(dossier)}</strong>
          <span className="statut" data-statut={statut}>{t(libelleStatut[statut])}</span>
        </span>
        <span className="ligne-bas">
          <span>{dossier.projet}</span>
          <span>{texteProgression(avancement, langue)}</span>
        </span>
        <span className="ligne-bas">
          <span>
            {tp(fiches.length, pluriels.defauts)} · {tp(erreurs, pluriels.erreursComptees)}
          </span>
        </span>
        <progress value={avancement.renseignes} max={avancement.total} aria-hidden="true" />
      </button>
    </li>
  );
}

export function ListeVerifications(props: {
  navigation: Navigation;
  persistance: EtatPersistance;
}) {
  const { t } = useLangue();
  const stockage = useStockage();
  const [etat, setEtat] = useState<Etat>();

  const actualiser = useCallback(async () => {
    const [dossiers, contenu, derniereSauvegarde] = await Promise.all([
      listerDossiers(stockage),
      stockage.toutLire(),
      lireDerniereSauvegarde(stockage),
    ]);
    setEtat({ dossiers, photos: contenu.photos.length, derniereSauvegarde });
  }, [stockage]);

  useEffect(() => {
    void actualiser();
  }, [actualiser]);

  const { aller } = props.navigation;
  const rappel = etat ? motifRappel(etat.dossiers, etat.derniereSauvegarde, Date.now()) : undefined;
  const allerALaSauvegarde = () =>
    document.getElementById('titre-sauvegarde')?.scrollIntoView({ behavior: 'smooth' });

  return (
    <>
      <EnTete titre={t('Mes vérifications')} />
      <main className="contenu">
        {rappel && (
          <div className="rappel" role="status">
            <p>
              <strong>{t('Pensez à sauvegarder.')}</strong> {t(messageRappel[rappel])}
            </p>
            <button type="button" className="principal" onClick={allerALaSauvegarde}>
              {t('Sauvegarder maintenant')}
            </button>
          </div>
        )}

        <button
          type="button"
          className="principal grand"
          onClick={() => aller({ nom: 'creation' })}
        >
          <IconePlus />
          {t('Nouvelle vérification')}
        </button>

        {etat && etat.dossiers.length > 0 && (
          <button
            type="button"
            className="secondaire grand"
            onClick={() => aller({ nom: 'statistiques' })}
          >
            {t('Mes statistiques')}
          </button>
        )}

        {!etat && <p className="aide">{t('Chargement…')}</p>}

        {etat && etat.dossiers.length === 0 && (
          <section className="carte vide">
            <p><strong>{t('Aucune vérification pour l’instant.')}</strong></p>
            <p className="aide">{t('Créez une vérification pour commencer.')}</p>
          </section>
        )}

        {etat && etat.dossiers.length > 0 && (
          <ul className="liste-dossiers" aria-label={t('Mes vérifications')}>
            {etat.dossiers.map(dossier => (
              <LigneDossier
                key={dossier.id}
                dossier={dossier}
                ouvrir={() => aller({ nom: 'dossier', id: dossier.id })}
              />
            ))}
          </ul>
        )}

        {etat && (
          <SauvegardePanneau
            dossiers={etat.dossiers.length}
            photos={etat.photos}
            derniereSauvegarde={etat.derniereSauvegarde}
            persistance={props.persistance}
            onModification={() => void actualiser()}
          />
        )}

        <p className="version">{t('Version')} {__VERSION_APPLICATION__}</p>
      </main>
    </>
  );
}
