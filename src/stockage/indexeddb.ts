// Stockage dans IndexedDB, la base de données intégrée au navigateur.
import type {
  ContenuComplet,
  Enregistrement,
  NomCollection,
  PhotoStockee,
  Stockage,
} from './types';
import { collections } from './types';

const NOM_BASE = 'atelier-qualite';
const VERSION_BASE = 1;
const MAGASIN_PHOTOS = 'photos';
const tousLesMagasins = [...collections, MAGASIN_PHOTOS];

/** Transforme une requête IndexedDB en promesse. */
function attendreRequete<T>(requete: IDBRequest<T>): Promise<T> {
  return new Promise((resoudre, rejeter) => {
    requete.onsuccess = () => resoudre(requete.result);
    requete.onerror = () => rejeter(requete.error);
  });
}

/** Attend la fin d'une transaction : écriture confirmée ou annulée. */
function attendreTransaction(transaction: IDBTransaction): Promise<void> {
  return new Promise((resoudre, rejeter) => {
    transaction.oncomplete = () => resoudre();
    transaction.onerror = () => rejeter(transaction.error);
    transaction.onabort = () => {
      rejeter(transaction.error ?? new Error('Enregistrement annulé.'));
    };
  });
}

function creerMagasins(base: IDBDatabase): void {
  for (const nom of tousLesMagasins) {
    if (!base.objectStoreNames.contains(nom)) {
      base.createObjectStore(nom, { keyPath: 'id' });
    }
  }
}

export function ouvrirBase(fabrique: IDBFactory = indexedDB): Promise<IDBDatabase> {
  const requete = fabrique.open(NOM_BASE, VERSION_BASE);
  requete.onupgradeneeded = () => creerMagasins(requete.result);
  return attendreRequete(requete);
}

export function creerStockageIndexedDB(base: IDBDatabase): Stockage {
  function magasin(nom: string, mode: IDBTransactionMode) {
    const transaction = base.transaction(nom, mode);
    return { transaction, magasin: transaction.objectStore(nom) };
  }

  async function lireTout(collection: NomCollection): Promise<Enregistrement[]> {
    const { magasin: m } = magasin(collection, 'readonly');
    return attendreRequete(m.getAll());
  }

  async function lire(collection: NomCollection, id: string) {
    const { magasin: m } = magasin(collection, 'readonly');
    const resultat: Enregistrement | undefined = await attendreRequete(m.get(id));
    return resultat;
  }

  async function ecrireDans(nom: string, valeur: object): Promise<void> {
    const { transaction, magasin: m } = magasin(nom, 'readwrite');
    m.put(valeur);
    await attendreTransaction(transaction);
  }

  async function supprimerDans(nom: string, id: string): Promise<void> {
    const { transaction, magasin: m } = magasin(nom, 'readwrite');
    m.delete(id);
    await attendreTransaction(transaction);
  }

  async function lirePhoto(id: string) {
    const { magasin: m } = magasin(MAGASIN_PHOTOS, 'readonly');
    const resultat: PhotoStockee | undefined = await attendreRequete(m.get(id));
    return resultat;
  }

  async function toutLire(): Promise<ContenuComplet> {
    // Une seule transaction : les trois listes sont lues au même instant.
    const transaction = base.transaction(tousLesMagasins, 'readonly');
    const lireMagasin = (nom: string) => attendreRequete(transaction.objectStore(nom).getAll());
    const [dossiers, reglages, photos] = await Promise.all([
      lireMagasin('dossiers'),
      lireMagasin('reglages'),
      lireMagasin(MAGASIN_PHOTOS),
    ]);
    return { dossiers, reglages, photos };
  }

  async function toutRemplacer(contenu: ContenuComplet): Promise<void> {
    return ecrireEnBloc(contenu, true);
  }

  async function toutAjouter(contenu: ContenuComplet): Promise<void> {
    return ecrireEnBloc(contenu, false);
  }

  async function ecrireEnBloc(contenu: ContenuComplet, effacer: boolean): Promise<void> {
    // Une seule transaction : si une écriture échoue, tout est annulé.
    const transaction = base.transaction(tousLesMagasins, 'readwrite');
    const remplir = (nom: string, valeurs: object[]) => {
      const m = transaction.objectStore(nom);
      if (effacer) m.clear();
      for (const valeur of valeurs) m.put(valeur);
    };
    const fin = attendreTransaction(transaction);
    try {
      remplir('dossiers', contenu.dossiers);
      remplir('reglages', contenu.reglages);
      remplir(MAGASIN_PHOTOS, contenu.photos);
    } catch (erreur) {
      // Une donnée refusée sur-le-champ : on annule tout ce qui précède.
      transaction.abort();
      await fin.catch(() => undefined);
      throw erreur;
    }
    await fin;
  }

  return {
    lireTout,
    lire,
    ecrire: (collection, enregistrement) => ecrireDans(collection, enregistrement),
    supprimer: (collection, id) => supprimerDans(collection, id),
    lirePhoto,
    ecrirePhoto: photo => ecrireDans(MAGASIN_PHOTOS, photo),
    supprimerPhoto: id => supprimerDans(MAGASIN_PHOTOS, id),
    toutLire,
    toutRemplacer,
    toutAjouter,
  };
}
