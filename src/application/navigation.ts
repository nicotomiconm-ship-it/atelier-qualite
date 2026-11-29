// Navigation entre écrans par l'adresse (#/...), pour que le bouton
// « retour » du téléphone fonctionne.
import { useCallback, useEffect, useState } from 'react';

export type Ecran =
  | { nom: 'liste' }
  | { nom: 'creation' }
  | { nom: 'dossier'; id: string }
  | { nom: 'rapport'; id: string }
  | { nom: 'statistiques' };

export function lireEcran(ancre: string): Ecran {
  const chemin = ancre.replace(/^#\/?/, '');
  if (chemin === 'nouveau') return { nom: 'creation' };
  if (chemin === 'statistiques') return { nom: 'statistiques' };
  const rapport = chemin.match(/^rapport\/([\w-]+)$/);
  if (rapport?.[1]) return { nom: 'rapport', id: rapport[1] };
  const dossier = chemin.match(/^dossier\/([\w-]+)$/);
  if (dossier?.[1]) return { nom: 'dossier', id: dossier[1] };
  return { nom: 'liste' };
}

export function adresseEcran(ecran: Ecran): string {
  if (ecran.nom === 'creation') return '#/nouveau';
  if (ecran.nom === 'dossier') return '#/dossier/' + ecran.id;
  if (ecran.nom === 'rapport') return '#/rapport/' + ecran.id;
  if (ecran.nom === 'statistiques') return '#/statistiques';
  return '#/';
}

export interface Navigation {
  ecran: Ecran;
  /** Ouvre un écran ; le bouton « retour » ramène au précédent. */
  aller: (ecran: Ecran) => void;
  /** Remplace l'écran actuel sans créer d'entrée « retour ». */
  remplacer: (ecran: Ecran) => void;
  /** Revient à l'écran précédent de l'application, ou à la liste. */
  retour: () => void;
}

/** Nombre d'écrans ouverts dans l'application avant celui-ci. */
function profondeur(): number {
  const etat: unknown = history.state;
  if (etat && typeof etat === 'object' && 'profondeur' in etat) {
    return Number(etat.profondeur) || 0;
  }
  return 0;
}

export function useNavigation(): Navigation {
  const [ecran, setEcran] = useState<Ecran>(() => lireEcran(location.hash));

  useEffect(() => {
    const suivre = () => setEcran(lireEcran(location.hash));
    window.addEventListener('popstate', suivre);
    return () => window.removeEventListener('popstate', suivre);
  }, []);

  const aller = useCallback((suivant: Ecran) => {
    history.pushState({ profondeur: profondeur() + 1 }, '', adresseEcran(suivant));
    setEcran(suivant);
    window.scrollTo(0, 0);
  }, []);

  const remplacer = useCallback((suivant: Ecran) => {
    history.replaceState({ profondeur: profondeur() }, '', adresseEcran(suivant));
    setEcran(suivant);
    window.scrollTo(0, 0);
  }, []);

  const retour = useCallback(() => {
    if (profondeur() > 0) history.back();
    else remplacer({ nom: 'liste' });
  }, [remplacer]);

  return { ecran, aller, remplacer, retour };
}
