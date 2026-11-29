// Interface unique de stockage. Les écrans ne parlent qu'à elle : on pourra
// plus tard brancher un PC local ou un hébergement sans toucher aux écrans.

/** Les collections d'enregistrements gardées sur l'appareil. */
export const collections = ['dossiers', 'reglages'] as const;
export type NomCollection = (typeof collections)[number];

/** Un enregistrement : un objet JSON avec un identifiant texte. */
export interface Enregistrement {
  id: string;
  [cle: string]: unknown;
}

/** Une photo : ses octets bruts (JPEG) et son type. */
export interface PhotoStockee {
  id: string;
  type: string;
  octets: ArrayBuffer;
}

/** Tout ce que contient l'appareil, utilisé pour l'export et l'import. */
export interface ContenuComplet {
  dossiers: Enregistrement[];
  reglages: Enregistrement[];
  photos: PhotoStockee[];
}

export interface Stockage {
  lireTout(collection: NomCollection): Promise<Enregistrement[]>;
  lire(collection: NomCollection, id: string): Promise<Enregistrement | undefined>;
  ecrire(collection: NomCollection, enregistrement: Enregistrement): Promise<void>;
  supprimer(collection: NomCollection, id: string): Promise<void>;
  lirePhoto(id: string): Promise<PhotoStockee | undefined>;
  ecrirePhoto(photo: PhotoStockee): Promise<void>;
  supprimerPhoto(id: string): Promise<void>;
  /** Lit tout le contenu en une seule fois (pour la sauvegarde). */
  toutLire(): Promise<ContenuComplet>;
  /** Remplace tout le contenu : tout réussit ou rien ne change. */
  toutRemplacer(contenu: ContenuComplet): Promise<void>;
  /** Ajoute des enregistrements sans rien effacer : tout réussit ou rien ne change. */
  toutAjouter(contenu: ContenuComplet): Promise<void>;
}
