// Réception d'une sauvegarde par « Partager » d'Android (cible de partage).
// Ce script est ajouté au service worker (le programme qui fait marcher
// l'application hors ligne). Le téléphone envoie le fichier partagé à
// l'adresse « recevoir-sauvegarde » ; on le range dans le cache du téléphone,
// puis on ouvre l'application, qui le vérifie avant tout import.
// Rien ne part sur Internet : tout se passe dans le téléphone.

const CACHE_PARTAGE = 'aq-partage-recu';
const ADRESSE_RECEPTION = 'recevoir-sauvegarde';
const CLE_FICHIER = 'sauvegarde-recue';

function adresseDansApplication(chemin) {
  return new URL(chemin, self.registration.scope).href;
}

function estReception(requete) {
  if (requete.method !== 'POST') return false;
  const attendue = new URL(adresseDansApplication(ADRESSE_RECEPTION));
  return new URL(requete.url).pathname === attendue.pathname;
}

async function rangerFichier(requete) {
  const formulaire = await requete.formData();
  const fichier = formulaire.getAll('sauvegarde').find(valeur => valeur instanceof File);
  if (!fichier) return;
  const cache = await caches.open(CACHE_PARTAGE);
  const entetes = { 'X-Nom-Fichier': encodeURIComponent(fichier.name) };
  await cache.put(adresseDansApplication(CLE_FICHIER), new Response(fichier, {
    headers: entetes,
  }));
}

async function recevoir(requete) {
  try {
    await rangerFichier(requete);
  } catch {
    // Fichier illisible : l'application s'ouvre simplement, sans import.
  }
  return Response.redirect(self.registration.scope, 303);
}

self.addEventListener('fetch', evenement => {
  if (estReception(evenement.request)) {
    evenement.respondWith(recevoir(evenement.request));
  }
});
