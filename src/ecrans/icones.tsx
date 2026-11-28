// Petites icônes dessinées ici (traits simples), sans bibliothèque.
import type { ReactNode } from 'react';

function Icone(props: { taille?: number; children: ReactNode }) {
  const taille = props.taille ?? 18;
  return (
    <svg viewBox="0 0 24 24" width={taille} height={taille} fill="none" stroke="currentColor"
      strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {props.children}
    </svg>
  );
}

export function IconeRetour() {
  return <Icone><path d="M19 12H5M11 18l-6-6 6-6" /></Icone>;
}

export function IconeSuivant() {
  return <Icone><path d="M5 12h14M13 6l6 6-6 6" /></Icone>;
}

export function IconeCoche() {
  return <Icone taille={15}><path d="m5 12 5 5 9-10" /></Icone>;
}

export function IconePlus() {
  return <Icone><path d="M12 5v14M5 12h14" /></Icone>;
}
