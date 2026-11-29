import { useEffect, useState } from 'react';
import { retirerDonneesEssai } from '../dossiers/nettoyage';
import { CreationDossier } from '../ecrans/CreationDossier';
import { EcranDossier } from '../ecrans/EcranDossier';
import { ListeVerifications } from '../ecrans/ListeVerifications';
import { EcranRapport } from '../rapports/EcranRapport';
import { EcranStatistiques } from '../statistiques/EcranStatistiques';
import { FournisseurLangue } from '../langue/LangueContexte';
import { langueParDefaut, traduire, type Langue } from '../langue/traduire';
import { MiseAJour } from '../pwa/MiseAJour';
import { creerStockageIndexedDB, ouvrirBase } from '../stockage/indexeddb';
import { demanderPersistance, type EtatPersistance } from '../stockage/persistance';
import { enregistrerLangue, lireLangue } from '../stockage/reglages';
import { FournisseurStockage } from '../stockage/StockageContexte';
import type { Stockage } from '../stockage/types';
import { useNavigation, type Navigation } from './navigation';

type Demarrage =
  | { etat: 'chargement' }
  | { etat: 'erreur' }
  | { etat: 'pret'; stockage: Stockage; persistance: EtatPersistance };

async function demarrer() {
  const stockage = creerStockageIndexedDB(await ouvrirBase());
  // Les tableaux fictifs du bouton d'essai de l'étape 1 n'ont plus lieu d'être.
  await retirerDonneesEssai(stockage);
  const [langue, persistance] = await Promise.all([lireLangue(stockage), demanderPersistance()]);
  return { stockage, langue, persistance };
}

function EcranActuel(props: { navigation: Navigation; persistance: EtatPersistance }) {
  const { navigation } = props;
  const { ecran } = navigation;
  if (ecran.nom === 'creation') return <CreationDossier navigation={navigation} />;
  if (ecran.nom === 'statistiques') return <EcranStatistiques navigation={navigation} />;
  if (ecran.nom === 'rapport') {
    return <EcranRapport key={ecran.id} id={ecran.id} navigation={navigation} />;
  }
  if (ecran.nom === 'dossier') {
    return <EcranDossier key={ecran.id} id={ecran.id} navigation={navigation} />;
  }
  return <ListeVerifications navigation={navigation} persistance={props.persistance} />;
}

export function Application() {
  const [demarrage, setDemarrage] = useState<Demarrage>({ etat: 'chargement' });
  const [langue, setLangue] = useState<Langue>(langueParDefaut(navigator.languages));
  const navigation = useNavigation();

  useEffect(() => {
    demarrer()
      .then(({ stockage, langue: enregistree, persistance }) => {
        if (enregistree) setLangue(enregistree);
        setDemarrage({ etat: 'pret', stockage, persistance });
      })
      .catch(() => setDemarrage({ etat: 'erreur' }));
  }, []);

  useEffect(() => {
    document.documentElement.lang = langue;
  }, [langue]);

  function changerLangue(nouvelle: Langue) {
    setLangue(nouvelle);
    if (demarrage.etat === 'pret') void enregistrerLangue(demarrage.stockage, nouvelle);
  }

  if (demarrage.etat === 'chargement') {
    return <p className="demarrage">{traduire(langue, 'Chargement…')}</p>;
  }
  if (demarrage.etat === 'erreur') {
    const texte = 'Stockage indisponible sur ce navigateur : '
      + 'les données ne peuvent pas être enregistrées.';
    return <p className="demarrage erreur" role="alert">{traduire(langue, texte)}</p>;
  }
  return (
    <FournisseurStockage stockage={demarrage.stockage}>
      <FournisseurLangue langue={langue} changerLangue={changerLangue}>
        <MiseAJour />
        <EcranActuel navigation={navigation} persistance={demarrage.persistance} />
      </FournisseurLangue>
    </FournisseurStockage>
  );
}
