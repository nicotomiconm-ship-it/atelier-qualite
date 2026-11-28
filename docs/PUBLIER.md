# Publier l'application sur GitHub Pages

GitHub Pages est un hébergement gratuit en HTTPS. Il ne contient que le **code** de
l'application ; les données restent dans chaque téléphone.

La publication est automatique : à chaque envoi du code sur GitHub, le fichier
`.github/workflows/publier.yml` lance les tests, construit l'application et la met en ligne.
Si un test échoue, rien n'est publié.

## À savoir avant de commencer

- **Le code sera public.** Avec un compte GitHub gratuit, GitHub Pages exige un dépôt public :
  tout le monde peut lire le code et les documents du dossier (dont `CLAUDE.md` et
  `docs/`), mais **aucune donnée** de contrôle. Le dossier `ancien/` n'est jamais envoyé.
  Si vous voulez un code privé, Cloudflare Pages accepte un dépôt privé gratuitement.
- **Le nom du compte apparaît dans l'adresse** : `https://<compte>.github.io/atelier-qualite/`.
  Vous pouvez choisir un nom neutre (sans votre nom ni celui de l'entreprise).

## Étapes à faire vous-même (une seule fois)

1. **Créer un compte** sur https://github.com (bouton « Sign up »). Vous choisissez
   vous-même l'adresse e-mail et le mot de passe ; ne me les communiquez pas.
2. **Créer un dépôt vide** : bouton « + » en haut à droite → « New repository ».
   - Repository name : `atelier-qualite`
   - Visibilité : **Public**
   - Ne cochez **rien** d'autre (pas de README, pas de .gitignore, pas de licence).
   - Bouton « Create repository ».
3. **Activer Pages** : dans le dépôt, « Settings » → « Pages » (menu de gauche) →
   « Source » : choisir **GitHub Actions**.
4. **M'envoyer l'adresse du dépôt**, par exemple `https://github.com/<compte>/atelier-qualite`.

## Ce que je ferai ensuite (avec votre accord)

1. Relier le dossier du projet à ce dépôt et envoyer le code (`git push`).
   Au premier envoi, une fenêtre GitHub s'ouvre pour vous connecter : c'est vous qui vous
   connectez, je ne vois pas le mot de passe.
2. Suivre la publication dans l'onglet « Actions » du dépôt (2 à 3 minutes).
3. Vous donner l'adresse finale : `https://<compte>.github.io/atelier-qualite/`.

## Installer sur le téléphone

- **Android (Chrome)** : ouvrir l'adresse, menu ⋮ → « Installer l'application »
  (ou « Ajouter à l'écran d'accueil »).
- **iPhone (Safari)** : ouvrir l'adresse, bouton Partager → « Sur l'écran d'accueil ».

Après une première ouverture, l'application fonctionne sans réseau. Quand une nouvelle
version est publiée, elle affiche « Nouvelle version disponible » avec un bouton
« Mettre à jour ».

## Mettre à jour plus tard

Chaque nouvelle étape commitée puis envoyée (`git push`) est publiée automatiquement.
