# Essayer l'application

Toutes les commandes se tapent dans PowerShell, dans le dossier du projet
(`C:\Users\User\Desktop\AtelierQualite_V2`).

## Sur le PC

1. Vérifier que tout est correct (tests + types) :

   ```powershell
   npm run verifier
   ```

2. Construire la version finale, puis la lancer :

   ```powershell
   npm run build
   npm run preview
   ```

3. Ouvrir **http://localhost:4173** dans Chrome ou Edge.
4. Pour l'installer comme une application : icône « Installer » à droite de la barre
   d'adresse.
5. Pour arrêter : `Ctrl + C` dans PowerShell.

Pendant le développement, `npm run dev` lance une version qui se recharge à chaque
modification (sans fonctionnement hors ligne).

## Sur le téléphone (même Wi-Fi que le PC)

```powershell
npm run build
npm run preview:reseau
```

La commande affiche une adresse « Network », par exemple `http://192.168.1.20:4173`.
Si Windows demande l'accès au réseau, autoriser seulement les **réseaux privés**.

**Limite importante :** cette adresse n'est pas en HTTPS (connexion sécurisée). Le téléphone
affiche les écrans, mais refuse alors l'installation, le hors-ligne, le calcul d'empreinte et
la création d'identifiants : l'export, l'import et l'ajout de tableau fictif échouent avec un
message « impossible ». C'est une protection du navigateur, pas un défaut de l'application.

Deux façons d'avoir le parcours complet sur le téléphone :

- **Recommandé : hébergement HTTPS gratuit** (GitHub Pages). Il faut un compte GitHub ; on
  publie seulement le code, jamais de données. Voir [PUBLIER.md](PUBLIER.md).
- **Pour un essai ponctuel avec Chrome Android :** ouvrir `chrome://flags`, chercher
  « Insecure origins treated as secure », y saisir l'adresse exacte du PC
  (ex. `http://192.168.1.20:4173`), choisir « Enabled », relancer Chrome. Cela abaisse la
  sécurité **uniquement pour cette adresse** ; remettre « Disabled » après l'essai.

## Recevoir une sauvegarde par « Partager » (Android)

Il faut que l'application soit **installée** sur le téléphone (icône sur l'écran d'accueil).

1. Dans WhatsApp, Gmail, Drive ou « Fichiers », sur le fichier `.aqsauvegarde` : **Partager**.
2. Choisir **Atelier Qualité** dans la liste.
3. L'application s'ouvre et vérifie le fichier : « Fichier reçu par partage », puis les
   choix habituels (« Ajouter les tableaux absents », ou « Restaurer »). Rien n'est importé
   sans votre appui.

Si « Atelier Qualité » n'apparaît pas dans la liste : Android met à jour l'application
installée en arrière-plan, parfois en un jour. Pour aller plus vite, désinstaller l'icône
(**après avoir exporté une sauvegarde**, car la désinstallation peut effacer les données),
puis réinstaller depuis Chrome et réimporter la sauvegarde.

Le fichier ne passe par aucun serveur : il va directement de l'application d'envoi à
Atelier Qualité, dans le téléphone.

## Ce qu'on peut essayer (étape 4)

- Tuile « Bilan » d'un tableau → « Rapport : PDF, CSV, Excel ».
  - « Imprimer / PDF » puis, comme imprimante, « Enregistrer en PDF ».
  - « CSV » et « Excel » enregistrent le fichier dans les téléchargements.
- « Mes vérifications » → « Mes statistiques » : chiffres, barres par gravité et catégorie,
  export CSV/Excel de tous les défauts.
- Importer une sauvegarde venant d'un autre téléphone → « Ajouter les tableaux absents ».
- Bandeau « Pensez à sauvegarder » : après une vérification terminée, ou au bout de 7 jours.

## Ce qu'on pouvait déjà essayer (étape 3)

- Sur un contrôle, « Non conforme » ouvre la fiche de défaut : description, gravité,
  photo (prise ou choisie), zone en mode panneau et porte séparés.
- Tuile « Défauts » : « Correction du défaut » (texte + photo), puis « Valider conforme ».
  Dans « Historique » : « Rectifier le comptage » (éléments, erreurs, justification).
- Tuile « Bilan » : état actuel, réserves listées, « Terminer la vérification ». Le tableau
  passe en consultation seule ; « Reprendre la vérification » demande un motif.
- Dans « Mes vérifications » : statuts « Terminé » ou « Terminé avec réserves ».

## Ce qu'on pouvait déjà essayer (étape 2)

- Choix FR / RO en haut à droite (le choix est retenu).
- « Nouvelle vérification » : créer un tableau fictif (projet, installation, schéma, codes
  salariés). Essayer un schéma « … rev B » (refusé) ou deux fois le même salarié en mode
  panneau et porte séparés (refusé).
- Parcours : Visuel → Matériel → Serrage et sections → Continuité, avec la barre
  d'avancement et le badge de chaque étape.
- Changer un résultat déjà saisi : un motif de correction est demandé ; l'historique garde
  tout.
- Revenir à « Mes vérifications » : le statut passe de « À faire » à « En cours » puis
  « Prêt à terminer ».
- « Exporter une sauvegarde » : télécharge un fichier `.aqsauvegarde`.
- « Importer une sauvegarde » : vérifie le fichier, affiche son contenu, demande confirmation.
  Un fichier modifié à la main est refusé.
- Couper le Wi-Fi après une première ouverture : l'application s'ouvre quand même
  (version installée en HTTPS ou sur le PC).
