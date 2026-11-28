// Demande au navigateur de ne pas effacer les données de l'application
// quand l'appareil manque de place.

export type EtatPersistance = 'protege' | 'non-protege' | 'inconnu';

export async function demanderPersistance(): Promise<EtatPersistance> {
  const gestion = globalThis.navigator?.storage;
  if (!gestion?.persist || !gestion.persisted) return 'inconnu';
  try {
    if (await gestion.persisted()) return 'protege';
    return (await gestion.persist()) ? 'protege' : 'non-protege';
  } catch {
    return 'inconnu';
  }
}
