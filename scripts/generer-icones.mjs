// Génère les icônes PNG de l'application (bouclier avec coche) sans
// bibliothèque externe. Lancer : npm run icones
import { mkdirSync, writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';

const FOUGERE = [0x2f, 0x70, 0x4d];
const CREME = [0xf7, 0xf4, 0xeb];
const DOSSIER = new URL('../public/icones/', import.meta.url);

// Bouclier dans une grille de 24 × 24, comme le logo de l'en-tête.
const bouclier = [
  [12, 3], [19, 6], [19, 11], [18.6, 13.5], [17.5, 15.8], [15.8, 17.9], [14, 19.5],
  [12, 20.5], [10, 19.5], [8.2, 17.9], [6.5, 15.8], [5.4, 13.5], [5, 11], [5, 6],
];
const coche = [[8.6, 12], [11, 14.4], [15.4, 10]];
const EPAISSEUR_COCHE = 2.4;

function dansPolygone(x, y, points) {
  let dedans = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [xi, yi] = points[i];
    const [xj, yj] = points[j];
    const coupe = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi;
    if (coupe) dedans = !dedans;
  }
  return dedans;
}

function distanceSegment(x, y, [ax, ay], [bx, by]) {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(x - (ax + t * dx), y - (ay + t * dy));
}

function surCoche(x, y) {
  for (let i = 1; i < coche.length; i++) {
    if (distanceSegment(x, y, coche[i - 1], coche[i]) <= EPAISSEUR_COCHE / 2) return true;
  }
  return false;
}

function dansCarreArrondi(x, y, taille, rayon) {
  const cx = Math.min(Math.max(x, rayon), taille - rayon);
  const cy = Math.min(Math.max(y, rayon), taille - rayon);
  return Math.hypot(x - cx, y - cy) <= rayon;
}

/** Couleur d'un point : [r, v, b, opacité]. */
function couleurPoint(x, y, options) {
  const { taille, echelle, arrondi } = options;
  if (arrondi && !dansCarreArrondi(x, y, taille, taille * 0.22)) return [0, 0, 0, 0];
  // Passage des pixels à la grille 24 × 24 du bouclier, centrée.
  const gx = (x - taille / 2) / ((taille * echelle) / 24) + 12;
  const gy = (y - taille / 2) / ((taille * echelle) / 24) + 11.75;
  if (dansPolygone(gx, gy, bouclier) && !surCoche(gx, gy)) return [...CREME, 255];
  return [...FOUGERE, 255];
}

function dessiner(options) {
  const { taille } = options;
  const pas = 4; // 4 × 4 échantillons par pixel pour lisser les bords.
  const lignes = Buffer.alloc(taille * (taille * 4 + 1));
  for (let y = 0; y < taille; y++) {
    const debut = y * (taille * 4 + 1);
    lignes[debut] = 0; // filtre PNG « aucun »
    for (let x = 0; x < taille; x++) {
      const somme = [0, 0, 0, 0];
      for (let sy = 0; sy < pas; sy++) {
        for (let sx = 0; sx < pas; sx++) {
          const c = couleurPoint(x + (sx + 0.5) / pas, y + (sy + 0.5) / pas, options);
          for (let k = 0; k < 3; k++) somme[k] += c[k] * c[3];
          somme[3] += c[3];
        }
      }
      const alpha = somme[3] / (pas * pas);
      const position = debut + 1 + x * 4;
      for (let k = 0; k < 3; k++) {
        lignes[position + k] = somme[3] ? Math.round(somme[k] / somme[3]) : 0;
      }
      lignes[position + 3] = Math.round(alpha);
    }
  }
  return lignes;
}

function bloc(type, donnees) {
  const longueur = Buffer.alloc(4);
  longueur.writeUInt32BE(donnees.length);
  const typeEtDonnees = Buffer.concat([Buffer.from(type, 'ascii'), donnees]);
  const controle = Buffer.alloc(4);
  controle.writeUInt32BE(crc32(typeEtDonnees));
  return Buffer.concat([longueur, typeEtDonnees, controle]);
}

function png(taille, lignes) {
  const entete = Buffer.alloc(13);
  entete.writeUInt32BE(taille, 0);
  entete.writeUInt32BE(taille, 4);
  entete[8] = 8; // 8 bits par couleur
  entete[9] = 6; // rouge, vert, bleu, opacité
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    bloc('IHDR', entete),
    bloc('IDAT', deflateSync(lignes, { level: 9 })),
    bloc('IEND', Buffer.alloc(0)),
  ]);
}

const icones = [
  { nom: 'icone-192.png', taille: 192, echelle: 0.78, arrondi: true },
  { nom: 'icone-512.png', taille: 512, echelle: 0.78, arrondi: true },
  // Icône « masquable » : le téléphone la découpe, le dessin reste au centre.
  { nom: 'icone-masquable-512.png', taille: 512, echelle: 0.6, arrondi: false },
  { nom: 'icone-apple-180.png', taille: 180, echelle: 0.7, arrondi: false },
];

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
  <rect width="24" height="24" rx="5" fill="#2f704d"/>
  <path d="M12 3 5 6v5c0 4.4 3 8.3 7 9.5 4-1.2 7-5.1 7-9.5V6z" fill="#f7f4eb"/>
  <path d="m8.6 12 2.4 2.4 4.4-4.4" fill="none" stroke="#2f704d" stroke-width="2.4"
    stroke-linecap="round" stroke-linejoin="round"/>
</svg>
`;

mkdirSync(DOSSIER, { recursive: true });
for (const icone of icones) {
  writeFileSync(new URL(icone.nom, DOSSIER), png(icone.taille, dessiner(icone)));
  console.log('Icône créée : public/icones/' + icone.nom);
}
writeFileSync(new URL('icone.svg', DOSSIER), svg);
console.log('Icône créée : public/icones/icone.svg');
