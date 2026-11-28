import { createContext, useContext, type ReactNode } from 'react';
import { traduire, type Langue, type Valeurs } from './traduire';

interface OutilsLangue {
  langue: Langue;
  changerLangue: (langue: Langue) => void;
  /** Traduit une phrase française dans la langue choisie. */
  t: (texte: string, valeurs?: Valeurs) => string;
}

const Contexte = createContext<OutilsLangue | undefined>(undefined);

export function FournisseurLangue(props: {
  langue: Langue;
  changerLangue: (langue: Langue) => void;
  children: ReactNode;
}) {
  const { langue, changerLangue, children } = props;
  const t = (texte: string, valeurs?: Valeurs) => traduire(langue, texte, valeurs);
  return <Contexte.Provider value={{ langue, changerLangue, t }}>{children}</Contexte.Provider>;
}

export function useLangue(): OutilsLangue {
  const outils = useContext(Contexte);
  if (!outils) throw new Error('useLangue doit être utilisé dans FournisseurLangue.');
  return outils;
}
