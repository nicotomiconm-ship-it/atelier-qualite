// Tous les textes affichés avec un nombre accordé. Le roumain de chaque
// « plusieurs » est dans ro-v2.json, avec ses deux formes séparées par « | ».
import type { Pluriel } from './traduire';

export const pluriels = {
  defauts: { un: '{n} défaut', plusieurs: '{n} défauts' },
  defautsOuverts: { un: '{n} défaut ouvert', plusieurs: '{n} défauts ouverts' },
  erreursComptees: { un: '{n} erreur comptée', plusieurs: '{n} erreurs comptées' },
  elementsConcernes: { un: '{n} élément concerné', plusieurs: '{n} éléments concernés' },
  defautsLies: {
    un: '{n} défaut lié à ce contrôle',
    plusieurs: '{n} défauts liés à ce contrôle',
  },
  pointsNonVerifies: { un: '{n} point non vérifié', plusieurs: '{n} points non vérifiés' },
  controlesFaits: {
    un: '{faits} sur {n} contrôle fait',
    plusieurs: '{faits} sur {n} contrôles faits',
  },
  tableaux: { un: '{n} tableau', plusieurs: '{n} tableaux' },
  photos: { un: '{n} photo', plusieurs: '{n} photos' },
  tableauxAbsents: {
    un: '{n} tableau absent de cet appareil',
    plusieurs: '{n} tableaux absents de cet appareil',
  },
  tableauxPresents: {
    un: '{n} tableau déjà présent',
    plusieurs: '{n} tableaux déjà présents',
  },
} satisfies Record<string, Pluriel>;
