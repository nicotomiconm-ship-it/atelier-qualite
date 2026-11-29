# Plan : note « au premier contrôle », vocabulaire, gravité (étapes 4.1 à 4.4)

Ce plan prolonge l'étape 4 de `CLAUDE.md`. Il applique les décisions prises le 29 novembre 2026
après l'audit de la notation. **Une seule étape à la fois : commit git à la fin de chacune,
résumé en français avec des mots simples, et je valide avant la suivante.** À chaque étape,
dire comment l'essayer sur le téléphone et sur le PC (voir `docs/ESSAYER.md`).

## Décisions prises (à ne pas rediscuter)

| N° | Décision |
|---|---|
| D1 | Seuls les défauts du **premier contrôle** comptent dans la note. Premier contrôle = jusqu'au premier bilan « Terminer la vérification ». |
| D2 | Le **nombre d'erreurs** (et d'éléments) est affiché **à côté de la note**. |
| D3 | La note affichée est la **note du tableau**, pas une note de salarié. La note d'un salarié reste non affichée (elle attend la partie responsable). Cela remplace la décision « note non affichée » (P1) : à mettre à jour dans `docs/REGLES_METIER.md`. |
| D4 | Le **comptage n'entre pas dans la note** (comme dans l'ancienne version). |
| D5 | **Aucun poids, aucune formule, aucun seuil ne change.** Mineur 1, Modéré 3, Majeur 8, Critique 20 ; note = max(0, 100 − somme). |

À décider **plus tard, pas dans ce plan** : une pénalité qui tient compte du nombre d'erreurs ou
de la taille du tableau. Ne pas le construire.

## Garde-fous de ce plan

- `src/notation/notation.ts` et `src/notation/notation.test.ts` **ne changent pas** (vérifier
  avec `git diff` : aucune ligne modifiée). Le nouveau code appelle `calculerNote`.
- **Aucun changement du format des données** : l'instantané se recalcule depuis le journal, qui
  est complet et daté. Pas de migration, pas de nouvelle version de `docs/FORMAT_SAUVEGARDE.md`.
- Aucune nouvelle dépendance. Code lisible, aucune ligne de plus de 100 caractères.
- Données fictives seulement. `ancien/` reste en lecture seule.
- Tous les textes passent par le dictionnaire FR/RO (`src/langue/ro-v2.json`). Les nouvelles
  traductions roumaines sont **à faire relire par une personne roumanophone** : le dire dans le
  résumé de l'étape.
- Après chaque étape : `npm run verifier` vert avant le commit.

---

## Étape 4.1 : calcul de l'instantané « premier contrôle » (aucun écran)

**But :** une fonction qui rend ce que la note doit montrer, avec ses tests.

**À faire :**
1. Nouveau fichier `src/notation/premier-controle.ts`, fonctions pures, sans écran.
2. Entrée : le journal des défauts et le journal des bilans d'un tableau.
3. Règles :
   - Le premier contrôle se termine au **premier** événement de type `fin` du journal des
     bilans (le plus ancien).
   - Un défaut fait partie du premier contrôle si son constat est daté au plus tard à cet
     instant. Son état pour le calcul est celui de son **dernier événement daté au plus tard à
     cet instant** (gravité, comptage).
   - Rendre : `etat` (`provisoire` s'il n'y a pas encore de bilan `fin`, sinon `fige`), la note
     (appel de `calculerNote`), le nombre de défauts, le total des erreurs comptées, le total des
     éléments concernés, la pénalité, et `trouvesApres` (nombre de défauts constatés après
     l'instant du premier bilan).
   - Avant tout bilan : calcul sur tous les défauts actuels, `etat = provisoire`, `trouvesApres = 0`.
4. Comparer les dates comme le fait déjà `bilan.ts` (`Date.parse`).

**Tests (Vitest) à écrire :**
- Aucun défaut → 100, état `provisoire` tant qu'il n'y a pas de bilan, `fige` après.
- Un Majeur + un Mineur → 91, pénalité 9.
- Un défaut corrigé et validé **après** le bilan compte toujours (note inchangée).
- Un défaut constaté après une reprise : note inchangée, `trouvesApres` = 1.
- Comptage rectifié après le bilan : les erreurs et éléments de l'instantané ne bougent pas.
- Deux bilans `fin` (reprise puis nouvelle fin) : le premier reste la référence.
- Gravité absente ou inconnue : comptée Majeur (comme aujourd'hui).

**Comment l'essayer :** pas d'écran. Montrer le résultat de `npm run verifier`.

---

## Étape 4.2 : deux blocs dans le bilan et le rapport

**But :** séparer « Qualité à l'arrivée » et « Remise en conformité ».

**À faire :**
1. Dans `src/bilan/SectionBilan.tsx` : un bloc **Qualité à l'arrivée** avec la note sur 100, le
   nombre de défauts, les **erreurs comptées**, les **éléments concernés** et la **pénalité**.
   Si l'état est `provisoire`, l'écrire (« note provisoire »). Une ligne « trouvés après le
   premier contrôle : N » quand N > 0.
2. Un bloc **Remise en conformité** : défauts résolus, ouverts, bloquants ouverts, et le
   **délai moyen de correction**. Définition à me confirmer avant de coder : délai entre le
   constat et la validation acceptée du même défaut, moyenne sur les défauts résolus, en heures
   si moins d'un jour, sinon en jours.
3. Même contenu dans le rapport (`src/rapports/contenu.ts`, `EcranRapport.tsx`) et dans la
   feuille « Synthèse » de l'Excel. **Ne pas changer les colonnes du CSV** sans mon accord.
4. Les « Réserves » du bilan : quand un point est « Non conforme » mais que son défaut lié est
   résolu, ajouter « défaut corrigé et validé » à la ligne. La règle (le point reste une réserve)
   ne change pas.
5. Mettre à jour `docs/REGLES_METIER.md` : une nouvelle section 12.5 avec D1 à D5, et corriger P1
   et P9 (la note du tableau est maintenant affichée).

**Tests :** les tests de `bilan`, de `rapports` et de `statistiques` existants restent verts ;
ajouter des tests sur le contenu du rapport (note, erreurs, éléments, « provisoire »).

**Scénario d'essai (données fictives) :**
1. Créer un tableau. Ajouter un défaut Majeur : 10 fils mal raccordés (10 erreurs, 10 éléments).
   Ajouter un défaut Mineur : 1 erreur, 1 élément.
2. Avant « Terminer la vérification » : « note provisoire 91/100 · 2 défauts · 11 erreurs ·
   11 éléments · pénalité −9 ».
3. Terminer la vérification : la note devient définitive, mêmes chiffres.
4. Reprendre la vérification et ajouter un défaut Critique : la note reste 91, la ligne « trouvés
   après le premier contrôle : 1 » apparaît, et le bloc « Remise en conformité » montre
   l'état actuel.
5. Corriger et valider le Majeur : la note reste 91 ; les « résolus » passent à 1.

---

## Étape 4.3 : un seul vocabulaire, de vrais pluriels

**But :** que les mêmes mots soient utilisés partout.

**Vocabulaire retenu :** **défaut** (une fiche), **erreurs comptées**, **éléments concernés**.
Ne plus utiliser « fiche », « défauts techniques comptabilisés », « fiche(s) », « erreur(s) ».

**À faire :**
1. Gérer le pluriel dans `src/langue/traduire.ts` (par exemple une forme au singulier, une au
   pluriel) pour supprimer tous les « (s) » : liste des tableaux, tuiles de l'écran d'un tableau,
   écran Défauts, cartes de défaut, bilan, statistiques, rapport, exports.
2. Roumain : le pluriel a trois formes (1 ; de 2 à 19 ; à partir de 20 avec « de »). Le prévoir
   dès le départ.
3. Corriger la phrase d'avancement : « 0 sur 4 contrôles faits » au lieu de « 0 contrôles sur
   4 renseignés ».
4. Masquer la ligne « Salarié proposé : … attribution à confirmer plus tard » du formulaire de
   défaut tant que la partie responsable n'existe pas. Les données ne changent pas.
5. Replier le long texte d'avertissement (mise sous tension, livraison) de l'écran Défauts et du
   bas du bilan derrière un petit « i », sans en changer le contenu.

**Tests :** adapter `traduire.test.ts` ; ajouter des tests de pluriel en français et en roumain.

**Comment l'essayer :** parcourir la liste, un tableau, les défauts, le bilan et les
statistiques avec 0, 1 et 2 défauts, en FR puis en RO.

---

## Étape 4.4 : aide à la gravité

**But :** que deux vérificateurs choisissent la même gravité pour le même défaut.

**À faire :**
1. Sous les quatre boutons de gravité, un lien « Aide » qui ouvre une ligne d'exemple par niveau
   (voir ci-dessous).
2. Une **gravité conseillée selon le type de défaut**, affichée en texte (« Conseillée pour ce
   type : Majeur »). **Ne jamais présélectionner** : le vérificateur choisit toujours. Pas de
   conseil pour « Autre défaut ». Ajouter la table dans `src/defauts/catalogue.ts`.
3. Créer `docs/GRAVITE_PAR_TYPE.md` avec la table ci-dessous. C'est une **ébauche à faire valider
   par moi et par mon collègue** (sécurité électrique) avant de la considérer comme définitive.

**Exemples par niveau (ébauche) :**
- **Critique** : risque pour les personnes ou le matériel à la mise sous tension.
- **Majeur** : le tableau ne fonctionne pas ou fonctionne mal.
- **Modéré** : ça fonctionne, mais il faut reprendre le travail.
- **Mineur** : repérage, étiquette, rangement, documentation.

**Table type → gravité conseillée (ébauche) :**

| Type de défaut | Gravité conseillée |
|---|---|
| Liaison PE manquante | Critique |
| Mauvaise polarité | Critique |
| Protection incorrecte | Critique |
| Fil absent | Majeur |
| Mauvais raccordement | Majeur |
| Mauvaise borne | Majeur |
| Contact NO/NC incorrect | Majeur |
| Section incorrecte | Majeur |
| Conducteur endommagé | Majeur |
| Référence composant incorrecte | Majeur |
| Liaison équipotentielle non conforme | Majeur |
| Discordance entre schéma et tableau | Majeur |
| Mauvais repère | Modéré |
| Mauvais sertissage | Modéré |
| Embout absent | Modéré |
| Blindage non conforme | Modéré |
| Fixation incorrecte | Modéré |
| Mauvaise implantation | Modéré |
| Accessoire manquant | Modéré |
| Défaut mécanique | Modéré |
| Absence de repère | Mineur |
| Étiquette incorrecte | Mineur |
| Défaut documentaire | Mineur |
| Autre défaut | (aucun conseil) |

**Tests :** chaque type du catalogue a un conseil ou une absence de conseil explicite ; le conseil
ne modifie jamais la gravité enregistrée.

---

## Annexe : ergonomie (à planifier après, à valider avec moi avant de coder)

Issue de l'audit du 29 novembre, dans l'ordre d'importance :
1. Barre d'étapes compacte et fixe en haut de l'écran d'un tableau, pour que les boutons de
   réponse soient visibles sans défiler (aujourd'hui, environ 550 px d'en-tête, de progression et
   de tuiles passent avant le contrôle).
2. « Valider conforme » : confirmation légère ou « Annuler » pendant quelques secondes. La
   réouverture d'un défaut reste réservée à la partie responsable : à décider.
3. Après la validation du dernier défaut d'un point : proposer « Passer ce point à Conforme ? ».
4. « Rectifier le comptage » visible sur la carte du défaut, pas caché dans « Historique ».
5. Défauts d'affichage : numéro de schéma coupé en deux (« ES26- / 001A »), « 1 · 100 % » sur deux
   lignes, en-tête « Précisions » coupé dans le rapport, hauteurs de tuiles inégales, sélecteur
   FR/RO à 36 px, badges en 12 px.
6. Recherche et tri dans « Mes vérifications ».
