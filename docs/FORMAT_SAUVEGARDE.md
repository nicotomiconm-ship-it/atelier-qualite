# Format du fichier de sauvegarde — version 1

Extension : `.aqsauvegarde`. Exemple de nom : `atelier-qualite_2026-11-28_09-05.aqsauvegarde`
(date et heure de l'export, en temps universel).

Le fichier est du texte JSON (lisible avec un éditeur de texte). Il contient toutes les données
de l'appareil et les photos, et une empreinte SHA-256 qui permet de détecter la moindre
modification.

## Structure

```json
{
  "format": "atelier-qualite-sauvegarde",
  "version": 1,
  "creeLe": "2026-11-28T09:05:00.000Z",
  "application": "0.1.0",
  "contenu": {
    "dossiers": [ { "id": "…", "…": "…" } ],
    "reglages": [ { "id": "…", "…": "…" } ],
    "photos": [
      {
        "id": "…",
        "type": "image/jpeg",
        "taille": 48213,
        "sha256": "64 caractères hexadécimaux",
        "base64": "octets de la photo encodés en base64"
      }
    ]
  },
  "integrite": {
    "algorithme": "SHA-256",
    "empreinte": "64 caractères hexadécimaux"
  }
}
```

| Champ | Sens |
|---|---|
| `format` | Toujours `atelier-qualite-sauvegarde`. Un autre fichier est refusé. |
| `version` | Version du format. Seule la version 1 est acceptée pour l'instant. |
| `creeLe` | Date de l'export (ISO 8601, temps universel). |
| `application` | Version de l'application qui a créé le fichier. |
| `contenu.dossiers` | Les tableaux. Chaque élément a un `id` unique. |
| `contenu.reglages` | Les réglages partageables. Chaque élément a un `id` unique. |
| `contenu.photos` | Les photos : taille en octets, empreinte SHA-256 propre, octets en base64. |
| `integrite.empreinte` | SHA-256 de tout le reste du fichier, écrit sous forme canonique. |

## Calcul de l'empreinte

1. On prend l'objet `{ format, version, creeLe, application, contenu }`.
2. On l'écrit en **JSON canonique** : clés triées par ordre alphabétique (ordre des codes
   Unicode), sans espaces, valeurs `undefined` omises.
3. On calcule le SHA-256 du texte obtenu (encodé en UTF-8), écrit en hexadécimal minuscule.

Code de référence : `src/sauvegarde/outils.ts` (`jsonCanonique`, `sha256Hex`) et
`src/sauvegarde/format.ts`.

## Vérifications à l'import, dans l'ordre

1. Le texte est un objet JSON → sinon « illisible ».
2. `format` correct → sinon « pas une sauvegarde Atelier Qualité ».
3. `version` égale à 1 → sinon « autre version de l'application ».
4. Structure complète, identifiants présents et sans doublon → sinon « incomplet ».
5. Empreinte globale identique → sinon « modifié ou abîmé ».
6. Chaque photo : taille et SHA-256 identiques → sinon « photo abîmée ».

Au moindre écart, **rien n'est importé**. Si tout est correct, l'application affiche le nombre
de tableaux et de photos, combien sont absents de l'appareil, et propose :

- **Ajouter les tableaux absents** (partage entre collègues) : les tableaux du fichier qui
  n'existent pas sur l'appareil sont ajoutés avec leurs photos. Un tableau déjà présent
  (même identifiant) ou dont le numéro de schéma est déjà utilisé n'est **jamais modifié**.
  Les réglages de l'appareil ne changent pas.
- **Restaurer : remplacer toutes les données** : les données de l'appareil sont remplacées
  par celles du fichier.

Dans les deux cas, l'écriture se fait en une seule opération : tout réussit ou rien ne change.

## Réglages propres à l'appareil

La langue (`langue`) et la date de dernière sauvegarde (`derniere-sauvegarde`) ne sont pas
exportées. À l'import, ceux de l'appareil sont conservés.

## Limites connues

- Le fichier n'est pas chiffré : il doit être rangé et transmis avec soin.
- Un même tableau modifié sur deux appareils n'est pas fusionné : celui de l'appareil est
  gardé tel quel.
- Sur téléphone, le fichier est enregistré comme fichier binaire pour garder son nom
  `.aqsauvegarde` ; Android ne sait pas l'ouvrir seul : on l'importe depuis l'application.
