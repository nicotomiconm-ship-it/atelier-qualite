import { useEffect, useState } from 'react';
import { Accueil } from '../ecrans/Accueil';
import { FournisseurLangue } from '../langue/LangueContexte';
import { langueParDefaut, traduire, type Langue } from '../langue/traduire';
import { MiseAJour } from '../pwa/MiseAJour';
import { creerStockageIndexedDB, ouvrirBase } from '../stockage/indexeddb';
import { demanderPersistance, type EtatPersistance } from '../stockage/persistance';
import { enregistrerLangue, lireLangue } from '../stockage/reglages';
import { FournisseurStockage } from '../stockage/StockageContexte';
import type { Stockage } from '../stockage/types';

type Demarrage =
  | { etat: 'chargement' }
  | { etat: 'erreur' }
  | { etat: 'pret'; stockage: Stockage; persistance: EtatPersistance };

async function demarrer() {
  const stockage = creerStockageIndexedDB(await ouvrirBase());
  const [langue, persistance] = await Promise.all([lireLangue(stockage), demanderPersistance()]);
  return { stockage, langue, persistance };
}

export function Application() {
  const [demarrage, setDemarrage] = useState<Demarrage>({ etat: 'chargement' });
  const [langue, setLangue] = useState<Langue>(langueParDefaut(navigator.languages));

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
        <Accueil persistance={demarrage.persistance} />
      </FournisseurLangue>
    </FournisseurStockage>
  );
}
