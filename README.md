# Atelier Qualité — V2

Contrôle qualité de tableaux électriques sur téléphone, en français et en roumain.
Gratuit, sans compte, sans serveur de données : tout reste sur l'appareil ; partage et
sauvegarde par fichier vérifié (SHA-256).

- Règles métier : [docs/REGLES_METIER.md](docs/REGLES_METIER.md)
- Gravité conseillée par type (ébauche) : [docs/GRAVITE_PAR_TYPE.md](docs/GRAVITE_PAR_TYPE.md)
- Format de sauvegarde : [docs/FORMAT_SAUVEGARDE.md](docs/FORMAT_SAUVEGARDE.md)
- Essayer sur PC et téléphone : [docs/ESSAYER.md](docs/ESSAYER.md)
- Publier sur GitHub Pages : [docs/PUBLIER.md](docs/PUBLIER.md)

## Organisation du code (`src/`)

| Dossier | Rôle |
|---|---|
| `application/` | Démarrage, navigation entre écrans. |
| `controle/` | Règles du parcours : points, résultats, avancement, badges, statuts. |
| `dossiers/` | Le tableau : création, enregistrement, appréciation visuelle. |
| `defauts/` | Fiches de défaut : catalogue, comptage, constat, correction, validation. |
| `notation/` | Note sur 100 (portée à l'identique, non affichée) ; profil de gravité au premier contrôle. |
| `bilan/` | Bilan de fin de vérification, réserves, reprise. |
| `photos/` | Prise, compression (2 400 px, 500 Kio) et affichage des photos. |
| `rapports/` | Rapport imprimable (PDF), CSV et Excel d'un tableau. |
| `statistiques/` | Statistiques personnelles de mes vérifications. |
| `ecrans/` | Écrans : liste, création, contrôle d'un tableau. |
| `stockage/` | Seule couche qui touche aux données (IndexedDB). |
| `sauvegarde/` | Export / import de fichier avec contrôle d'intégrité. |
| `langue/` | Dictionnaire FR → RO et traduction. |
| `pwa/` | Installation, hors-ligne, annonce de mise à jour. |
| `style/`, `polices/` | Charte visuelle et polices (licence OFL). |

## Commandes

| Commande | Effet |
|---|---|
| `npm install` | Télécharge les dépendances (une fois). |
| `npm run dev` | Version de travail sur http://localhost:5173 |
| `npm run verifier` | Types + tests automatiques. |
| `npm run build` | Construit la version finale dans `dist/`. |
| `npm run preview` | Lance la version finale sur http://localhost:4173 |
| `npm run icones` | Régénère les icônes dans `public/icones/`. |

## Dépendances

| Dépendance | Utilité |
|---|---|
| react, react-dom | Construire les écrans. |
| fflate | Fabriquer les fichiers Excel (archives zip). |
| vite, @vitejs/plugin-react | Lancer et construire l'application. |
| typescript, @types/* | Vérifier le code avant exécution. |
| vitest | Tests automatiques. |
| fake-indexeddb | Tests seulement : imite le stockage du navigateur. |
| vite-plugin-pwa | Installation sur téléphone et fonctionnement hors ligne. |

L'ancienne version est dans `ancien/` (lecture seule, exclue de git).
