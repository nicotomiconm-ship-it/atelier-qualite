import { createContext, useContext, type ReactNode } from 'react';
import type { Stockage } from './types';

const Contexte = createContext<Stockage | undefined>(undefined);

export function FournisseurStockage(props: { stockage: Stockage; children: ReactNode }) {
  return <Contexte.Provider value={props.stockage}>{props.children}</Contexte.Provider>;
}

/** Donne accès au stockage depuis n'importe quel écran. */
export function useStockage(): Stockage {
  const stockage = useContext(Contexte);
  if (!stockage) throw new Error('useStockage doit être utilisé dans FournisseurStockage.');
  return stockage;
}
