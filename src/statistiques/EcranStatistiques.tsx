import { useEffect, useState } from 'react';
import type { Navigation } from '../application/navigation';
import { libelleStatut, type StatutDossier } from '../controle/progression';
import { listerDossiers } from '../dossiers/depot';
import type { Dossier } from '../dossiers/modele';
import { EnTete } from '../ecrans/EnTete';
import { useLangue } from '../langue/LangueContexte';
import { construireRapport } from '../rapports/contenu';
import { csvDefauts } from '../rapports/csv';
import { creerClasseur, feuilleDefauts } from '../rapports/excel';
import { telecharger } from '../sauvegarde/fichiers';
import { useStockage } from '../stockage/StockageContexte';
import { calculerStatistiques, type Repartition } from './statistiques';

const ordreStatuts: StatutDossier[] = ['todo', 'progress', 'ready', 'done', 'reserve'];

function Barres(props: { titre: string; lignes: Repartition[] }) {
  const { t } = useLangue();
  const maximum = Math.max(1, ...props.lignes.map(l => l.fiches));
  return (
    <section className="carte">
      <h2>{props.titre}</h2>
      <ul className="barres">
        {props.lignes.map(ligne => (
          <li key={ligne.libelle}>
            <span className="barre-libelle">{t(ligne.libelle)}</span>
            <span className="barre-fond" aria-hidden="true">
              <span style={{ width: (ligne.fiches / maximum) * 100 + '%' }} />
            </span>
            <span className="barre-valeur">
              {t('{fiches} fiche(s) · {erreurs} erreur(s)', {
                fiches: ligne.fiches,
                erreurs: ligne.erreurs,
              })}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function EcranStatistiques(props: { navigation: Navigation }) {
  const { t, langue } = useLangue();
  const stockage = useStockage();
  const [dossiers, setDossiers] = useState<Dossier[]>();
  const locale = langue === 'ro' ? 'ro-RO' : 'fr-FR';
  const date = (iso: string) => (iso ? new Date(iso).toLocaleString(locale) : '');

  useEffect(() => {
    void listerDossiers(stockage).then(setDossiers);
  }, [stockage]);

  const retour = { libelle: t('Mes vérifications'), action: props.navigation.retour };
  if (!dossiers) return <p className="demarrage">{t('Chargement…')}</p>;

  const stats = calculerStatistiques(dossiers);
  const jour = new Date().toISOString().slice(0, 10);
  const rapports = () => dossiers.map(d => construireRapport(d, new Date().toISOString()));
  const exporterCsv = () =>
    telecharger('mes-verifications_' + jour + '.csv', csvDefauts(rapports(), t, date));
  const exporterExcel = () =>
    telecharger(
      'mes-verifications_' + jour + '.xlsx',
      creerClasseur([feuilleDefauts(rapports(), t, date)]),
    );

  return (
    <>
      <EnTete titre={t('Mes statistiques')} retour={retour} />
      <main className="contenu">
        <section className="carte">
          <h2>{t('Mes vérifications')}</h2>
          <dl className="faits">
            <div><dt>{t('Tableaux enregistrés')}</dt><dd>{stats.tableaux}</dd></div>
            {ordreStatuts.map(statut => (
              <div key={statut}>
                <dt>{t(libelleStatut[statut])}</dt>
                <dd>{stats.parStatut[statut]}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="carte">
          <h2>{t('Défauts trouvés')}</h2>
          <dl className="faits">
            <div><dt>{t('Fiches de non-conformité')}</dt><dd>{stats.totaux.sheets}</dd></div>
            <div>
              <dt>{t('Défauts techniques comptabilisés')}</dt>
              <dd>{stats.totaux.technicalErrors}</dd>
            </div>
            <div><dt>{t('Éléments concernés')}</dt><dd>{stats.totaux.affected}</dd></div>
            <div><dt>{t('Défauts résolus')}</dt><dd>{stats.resolus}</dd></div>
            <div><dt>{t('Défauts ouverts')}</dt><dd>{stats.totaux.open}</dd></div>
          </dl>
          <p className="aide">
            {t('Statistiques de vos propres vérifications. Aucune note de salarié n’est calculée.')}
          </p>
        </section>

        <Barres titre={t('Par gravité')} lignes={stats.parGravite} />
        <Barres titre={t('Par catégorie')} lignes={stats.parCategorie} />

        <section className="carte">
          <h2>{t('Types de défauts les plus fréquents')}</h2>
          {stats.parType.length === 0 && <p className="aide">{t('Aucun défaut enregistré.')}</p>}
          <ol className="types-frequents">
            {stats.parType.slice(0, 10).map(type => (
              <li key={type.libelle}>
                <span>{t(type.libelle)}</span>
                <strong>{type.nombre} · {Math.round(type.pourcentage)} %</strong>
              </li>
            ))}
          </ol>
        </section>

        <section className="carte">
          <h2>{t('Exporter tous mes défauts')}</h2>
          <div className="actions">
            <button type="button" className="secondaire" onClick={exporterCsv}>CSV</button>
            <button type="button" className="secondaire" onClick={exporterExcel}>Excel</button>
          </div>
        </section>
      </main>
    </>
  );
}
