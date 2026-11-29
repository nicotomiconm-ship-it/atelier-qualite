# Règles métier d'Atelier Qualité — cartographie de l'ancienne version

Étape 0 de la reconstruction. Ce document décrit **ce que fait l'ancien code**, pas ce que
fera la V2. Les points qui demandent une décision sont regroupés à la fin (partie 12).

- Source lue : `ancien/Atelier_Qualite_Code_Source_Complet_2026-11-27/` (lecture seule).
  Dans ce document, les chemins `lib/…`, `prototypes/…`, `scripts/…` partent de ce dossier.
- Date de lecture : 28 novembre 2026.
- Limite : Node.js n'est pas installé sur ce PC et l'archive ne contient pas les dépendances.
  Les anciens tests **n'ont pas été relancés**. Les résultats cités viennent des rapports
  d'audit fournis (`audit/lot1a1/`), dernier relevé : 773 tests, 733 réussis, 38 échecs,
  2 ignorés.

---

## 1. Petit lexique

| Mot | Sens dans l'application |
|---|---|
| Dossier / tableau | Un tableau électrique à contrôler. Un dossier = un tableau. |
| Point de contrôle | Une vérification précise (ex. « Serrage des raccordements »). |
| Programme | La liste des points de contrôle d'un tableau, figée à sa création. |
| Résultat | La réponse saisie pour un point : Conforme, Non conforme, Non vérifié, Non applicable. |
| Défaut / fiche de non-conformité | Un écart constaté, avec description, gravité, photo, comptage. |
| Journal | Liste d'événements qu'on ne modifie jamais : on ajoute une ligne, on n'efface pas. |
| Attribution | Le fait de dire « ce défaut vient du travail de tel salarié ». |
| Bilan | Le résumé enregistré à la fin d'une vérification. |
| Réserve | Un point qui empêche de dire « terminé sans réserve ». |

---

## 2. Le dossier (tableau)

### 2.1 Création par l'assistant

Formulaire `prototypes/application-sync/assistant-dossier-form.tsx`, contrôlé côté serveur
par `cloud-prototype/server.ts` (lignes 31-33 et 160-195).

| Champ | Règle |
|---|---|
| Projet | Obligatoire, 1 à 160 caractères. Liste des projets déjà connus proposée. |
| Installation | Obligatoire, 1 à 240 caractères (ex. « Station fictive 1 »). Devient le titre. |
| Numéro du schéma | Obligatoire, 1 à 240 caractères (ex. « CE26-079A »). Devient la référence. **Refusé s'il se termine par un suffixe de révision** (`rev`, `rév`, `révision` suivi d'un code, ex. « CE26-079A rev B »). |
| Réalisation | « Tableau complet » ou « Panneau et porte séparés ». |
| Réalisé par | Un salarié actif (obligatoire). En mode séparé, ce champ devient « Câblage du panneau ». |
| Câblage de la porte | Mode séparé seulement : obligatoire, **différent** du salarié du panneau. |
| Vérificateur | L'utilisateur connecté, affiché, non modifiable. |

Autres règles :
- Un numéro de schéma déjà utilisé est refusé (« Un dossier porte déjà ce numéro de schéma »),
  avec un bouton « Reprendre ce dossier ».
- En mode séparé, deux affectations sont créées automatiquement : salarié panneau → tâche
  `panel`, salarié porte → tâche `door`.
- La création exige un programme atelier approuvé, un type de tableau actif et au moins un
  salarié actif ; sinon « Programme atelier indisponible ».

### 2.2 Programme atelier (les points du parcours assistant)

Quatre points fixes, tous **facultatifs** (`requirement: optional`) et tous avec
**justification obligatoire pour « Non applicable »** (`outputs/split-wiring-fixture.json`) :

| Identifiant | Titre | Méthode |
|---|---|---|
| `atelier-apparatus` | Vérification du matériel | visuelle |
| `atelier-tightening` | Serrage des raccordements | raccordement statique |
| `atelier-sections` | Sections des câbles | visuelle |
| `atelier-continuity` | Continuité globale du câblage | raccordement statique |

Un tableau est « atelier » si son programme contient ces quatre points
(`prototypes/browser-sync/atelier-checks.ts`). Son nom affiché est « Installation · Schéma ».

L'ancien code contient aussi un moteur général de programmes (modèles général / projet /
tableau, versions, dérogations, mesures instrumentées, supervision) dans `lib/inspection/`.
Le parcours assistant n'en utilise qu'une petite partie (voir partie 12, point P7).

---

## 3. Parcours assistant

Sources : `prototypes/application-sync/shared-workspace.tsx`, `control-progress.ts`,
`visual-appraisal.tsx`, `mobile-workspace.tsx`, `cloud-prototype/server.ts` (`dossierFacts`).

### 3.1 Liste « Mes vérifications »

Chaque tableau affiche un statut calculé :

| Statut | Condition |
|---|---|
| `todo` — À faire | Aucun résultat, aucune mesure, aucun défaut. |
| `progress` — En cours | Au moins une saisie, mais pas tous les points renseignés. |
| `ready` — Prêt à terminer | Tous les points renseignés, du travail enregistré depuis le dernier bilan, pas de bilan en cours, et l'utilisateur a les droits `submit` + `record`. |
| `done` — Terminé | Bilan actuel sans réserve. |
| `reserve` — Terminé avec réserves | Bilan actuel avec réserves. |

Un tableau rouvert redevient « En cours » (ou « À faire »). La liste affiche aussi le nombre
d'erreurs comptées (somme des `countedErrors` des défauts).

### 3.2 Les étapes

Ordre : **Visuel → Matériel → Serrage et sections → Continuité**.

1. **Visuel** (facultatif). Appréciation globale « propreté et rangement des câbles » :
   Très bien, Bien, Moyen, Passable (Moyen et Passable en couleur safran). Elle est
   **indépendante des contrôles techniques et de la notation**. Bouton « Continuer vers le
   matériel ». Badge : « Renseigné » ou « Facultatif ».
2. **Matériel** (`atelier-apparatus`). Aide : vérifier l'emplacement et le type de chaque
   appareil (ex. RCBO C6 à la place d'un MCB C6), signaler tout appareil manquant.
   « Non vérifié » exige un motif (« Pourquoi le matériel n'a-t-il pas été vérifié ? »).
3. **Serrage et sections** : deux points dans la même étape (`atelier-tightening`,
   `atelier-sections`). Pour les sections, la saisie systématique est facultative : on décrit
   les écarts dans le défaut associé.
4. **Continuité** (`atelier-continuity`). Un **résultat global** seulement, pas de mesure
   détaillée (une mesure est refusée). « Non vérifié » exige le repère et la raison
   (ex. « Liaison X4:3 inaccessible »).

Bouton « Contrôle suivant » entre les points.

### 3.3 Badge de chaque étape (`atelierStepBadge`)

Ordre de priorité : Non conforme → À faire (un point sans résultat) → Non vérifié →
Non applicable (si tous NA) → Conforme. Cas particulier de l'étape à deux points :
« 1 conforme · 1 non applicable ».

### 3.4 Barre de progression (`controlEntries`)

- Total = points actifs (4).
- Renseignés = points ayant **au moins un résultat, y compris « Non vérifié »**.
- Texte : « 1 contrôle sur 4 renseigné », « 3 contrôles sur 4 renseignés » ;
  roumain : « 3 din 4 verificări completate ».
- Le nombre de points « Non vérifié » est affiché à part.

Attention : ce n'est pas le même calcul que `resultProgress` (voir partie 12, point P5).

### 3.5 Apparence à conserver

Conçu pour 390 px, vérifié à 320 px. Palette : fougère `#2f704d`, crème `#f7f4eb`,
encre `#27372f`, sauge `#e5efdf`, safran `#d8a54c`. Polices fournies : Bricolage Grotesque et
DM Sans (licence OFL, libres). En-tête : logo, sélecteur FR/RO, initiales du compte.

---

## 4. Résultats de contrôle

Source : `lib/inspection/results.ts`, `prototypes/browser-sync/domain.ts`.

Quatre états : `conforming` Conforme, `nonconforming` Non conforme, `unverified` Non vérifié,
`not-applicable` Non applicable. « À faire » = aucun résultat saisi (ce n'est pas un état
enregistré).

Règles :
- Le journal des résultats n'est jamais réécrit. Changer un résultat ajoute une
  **correction**, qui exige un **motif**.
- « Non applicable » exige une justification si le point le demande (cas des 4 points atelier).
- « Conforme » exige une photo ou un commentaire seulement si le point le prévoit (pas le cas
  des points atelier).
- Un point qui exige une mesure ne peut pas être déclaré conforme sans mesure valide
  (hors parcours atelier).
- Lier un défaut à un résultat n'est possible qu'avec « Non conforme » et un défaut existant
  du même tableau. Le lien ne crée ni défaut ni pénalité.
- Déclarer un défaut depuis un point atelier fait passer ce point à « Non conforme »
  automatiquement (si ce n'était pas déjà le cas).
- Limite : 5 000 événements par journal ; au-delà, refus sans rien effacer.
- Une nouvelle version du programme ne reprend jamais les résultats de l'ancienne.

---

## 5. Défauts

Sources : `prototypes/browser-sync/defects.ts`, `lib/defect-catalog.ts`,
`lib/quality-rating.ts`, `lib/inspection/results.ts`.

### 5.1 Contenu d'une fiche

| Champ | Valeurs |
|---|---|
| Description | Obligatoire, 1 à 4 000 caractères. |
| Catégorie | Câblage, Repérage, Assemblage, Composants. |
| Type | 24 types du catalogue (Fil absent, Mauvais raccordement, Mauvaise borne, Contact NO/NC incorrect, Mauvais repère, Absence de repère, Section incorrecte, Mauvais sertissage, Embout absent, Conducteur endommagé, Mauvaise polarité, Référence composant incorrecte, Protection incorrecte, Liaison PE manquante, Liaison équipotentielle non conforme, Blindage non conforme, Fixation incorrecte, Mauvaise implantation, Accessoire manquant, Défaut mécanique, Étiquette incorrecte, Discordance entre schéma et tableau, Défaut documentaire, Autre défaut). |
| Gravité | Mineur, Modéré, Majeur, Critique. |
| Bloquant | Oui / non. **Critique ⇒ toujours bloquant.** |
| Comptage | Voir partie 6. |
| Cause | À déterminer, Réalisation, Conception, Programmation, Matériel, Autre. |
| Salarié | Identifiant d'un salarié du tableau (facultatif). |
| Partie du tableau | `panel` Panneau, `door` Porte, `interconnection` Câblage panneau–porte, ou vide. |
| Zone concernée | Mode séparé seulement : panneau, porte, commune, inconnue (obligatoire en mode séparé, interdite sinon). |
| Attribution confirmée | Oui / non ; statut `pending` en attente, `confirmed` confirmée, `disputed` contestée. |
| Photo | Facultative. |
| Point lié | Facultatif : le point de contrôle d'origine. |

Les statistiques classent un type inconnu en « Non classé (historique) ».

### 5.2 Cycle de vie

États : **Ouvert → À revérifier → Clôturé**.

| Action | Effet | Qui (ancien code) |
|---|---|---|
| Constat (`defect`) | Crée la fiche, état Ouvert. | assistant et responsable |
| Correction | Texte obligatoire ; état À revérifier. | assistant et responsable |
| Validation simple | Acceptée → Clôturé ; refusée → reste À revérifier. Doit viser la **dernière** correction. Mention ajoutée : « Contrôle indépendant non établi. Aucune autorisation électrique finale. » | assistant et responsable |
| Contre-vérification | Comme la validation, mais **refusée si c'est la même personne que l'auteur de la correction**. | assistant et responsable |
| Réouverture | Motif obligatoire ; retour à Ouvert. | responsable seulement |
| Attribution | Change cause, salarié, partie, confirmation. | responsable (tableau complet) ; assistant aussi en mode séparé |
| Changement de comptage | Voir partie 6. | assistant et responsable |

Un défaut est « résolu » seulement s'il est Clôturé **et** qu'une validation acceptée vise sa
correction actuelle.

### 5.3 Photos

- Une photo peut accompagner le constat, la correction ou la validation, pas l'attribution ni
  le comptage.
- Chaque photo est classée par étape : initiale, correction (À revérifier), vérification
  (Clôturé). Plusieurs photos d'un même défaut restent un seul défaut et une seule pénalité.
- Formats acceptés : JPEG, PNG, WebP. Dernière version (cloud) : JPEG, côté maximal
  2 400 px, cible 300 000 octets, plafond **512 000 octets (500 Kio)**. L'ancienne application
  locale utilisait 3 000 px et qualité 0,9.

---

## 6. Comptage erreurs / éléments

Source : `lib/defect-counting.ts`, `defectCounts` dans `lib/inspection/report.ts`.

Une fiche porte deux nombres distincts :
- **Éléments concernés** (`affectedQuantity`) : combien d'éléments sont touchés
  (ex. 10 fils).
- **Erreurs comptées** (`countedErrors`) : combien d'erreurs on retient
  (ex. 10 étiquettes mal posées par la même erreur de fichier = 1 erreur ; 10 fils mal
  raccordés = 10 erreurs).

Règles :
- Entiers strictement positifs. Valeur par défaut : 1 / 1.
- Effort facultatif : faible, moyen, élevé.
- Justification (≤ 4 000 caractères) **obligatoire** si, à la création, les erreurs comptées
  sont différentes de 1, ou si l'on modifie ensuite l'un des deux nombres.
- Le **comptage initial** est conservé tel quel ; seuls les compteurs actuels changent.
- Le comptage **n'entre jamais dans la note** (commentaire explicite dans le code).

Totaux (`defectCounts`) pour une liste de fiches :
`sheets` nombre de fiches, `affected` somme des éléments, `technicalErrors` somme des
erreurs, `unknown` fiches sans comptage valide, `open` non clôturées, `blocking` bloquantes
non clôturées.

---

## 7. Notation sur 100

Source : `lib/quality-rating.ts`. **À porter à l'identique.**

### 7.1 Note d'un tableau

| Gravité | Poids (points retirés) | Rang |
|---|---|---|
| Mineur | 1 | 1 |
| Modéré | 3 | 2 |
| Majeur | 8 | 3 |
| Critique | 20 | 4 |

- Note = **max(0, 100 − somme des poids)**. Une fiche = une pénalité, quel que soit son
  comptage.
- Gravité absente ou inconnue ⇒ comptée comme **Majeur**.
- Le calcul rend aussi : nombre de fiches, nombre par gravité, rang moyen, gravité maximale.

### 7.2 Note individuelle d'un salarié

- Elle utilise la **note figée du premier contrôle** (`initialRating`), jamais les défauts
  trouvés après.
- Seuls comptent les défauts de cause **Réalisation**, attribués à ce salarié, avec
  **attribution confirmée**.
- Si le salarié ne fait pas partie des intervenants : pas de note.
- S'il reste un problème d'attribution sur le tableau : **pas de note**, sauf si la note a
  été validée « avec réserves » ; dans ce cas, seuls les défauts sans problème comptent.
- Problèmes d'attribution recherchés : origine « À déterminer » ; pour une cause Réalisation :
  salarié manquant, attribution non confirmée, partie du tableau manquante, salarié absent
  des intervenants, tâche non affectée à ce salarié.
- Une **révision d'attribution** séparée et tracée peut corriger les attributions sans
  toucher la preuve d'origine.
- Comparaison entre salariés : moyenne des notes des tableaux figés, notés et sans réserve.
  Le type « Pompage avec variateur » est regroupé avec « Variateur ».

Voir partie 12, point P1 : cette note n'existe que dans l'ancienne application, pas dans le
parcours assistant.

---

## 8. Statistiques par salarié (parcours récent)

Source : `prototypes/application-sync/employee-statistics.ts` et son test.

- Statut de chaque défaut : **contesté** si marqué ainsi ; **confirmé** si cause Réalisation,
  attribution confirmée et aucun problème d'attribution ; sinon **en attente**.
- Totaux d'un salarié : tableau complet ⇒ tous ses défauts ; mode séparé ⇒ seulement les
  confirmés.
- Totaux séparés : confirmés, en attente, contestés ; par catégorie, type et gravité.
- Défauts sans salarié : rangés dans « non attribués ». La somme salariés + non attribués =
  total de l'atelier (un tableau partagé n'est pas compté deux fois).
- La date d'un défaut est celle du constat initial, même après correction.
- Le nom gardé est le nom historique enregistré au moment du tableau.
- Ancien code : statistiques **réservées au responsable** (droit `supervise`).

---

## 9. Bilan de fin de vérification

Source : `prototypes/browser-sync/verification.ts`, test `verification-finalisation`.

### 9.1 Contenu du bilan

Tableau, réalisé par, vérificateur, nombre de fiches, défauts techniques comptés (somme des
erreurs), éléments concernés, défauts résolus, défauts ouverts, bloquants ouverts, points non
vérifiés, attributions non confirmées ou contestées, date de fin.

### 9.2 Réserves

Le bilan est « avec réserves » si au moins un de ces éléments existe :
- un point **À faire** (aucun résultat) ;
- un point **Non vérifié** (son motif est recopié) ;
- un point **Non conforme** (même si le défaut lié est corrigé) ;
- un **défaut non résolu** ;
- une réserve écrite à la main.

L'**observation finale** est un champ distinct : « RAS » ou un commentaire neutre ne crée
**pas** de réserve. Les attributions non confirmées sont comptées dans le bilan mais ne
créent pas à elles seules une réserve.

### 9.3 Règles de journal

- Terminer exige du travail réellement enregistré depuis le dernier bilan.
- Un bilan terminé ne peut pas être refait sans **reprise** explicite (motif obligatoire).
- Les anciens bilans ne sont jamais réécrits ; chaque reprise crée une nouvelle version.
- Le travail d'un responsable compte comme travail pour la reprise de l'assistant.
- Texte de portée : le bilan clôt le contrôle hors tension ; il **n'autorise ni mise sous
  tension, ni livraison**.

---

## 10. Entretiens et alertes

- **Entretien par tableau** (`board-interview.ts`) : ouvert automatiquement quand le total
  d'erreurs comptées d'un tableau atteint **7 ou plus** (et augmente) après un constat ou un
  changement de comptage. Contenu : défauts, erreurs, corrigées, encore ouvertes, participant.
- **Alerte inter-tableaux** (`quality-alert-candidates.ts`) : salarié avec **3 tableaux
  consécutifs à plus de 5 erreurs confirmées**. Ce mécanisme est **désactivé** côté serveur.
  Décision métier requise ; **ne pas réactiver** (partie 12, point P2).
- Ces deux fonctions relèvent de la partie responsable, repoussée.

---

## 11. Droits assistant / responsable

Source : `cloud-prototype/fixture.ts`, `commandPermission` dans `defects.ts`.

| Droit | Assistant | Responsable |
|---|:-:|:-:|
| Consulter, saisir (`inspect`, `record`) | ✓ | ✓ |
| Résultats, mesures, photos | ✓ | ✓ |
| Constat de défaut, comptage | ✓ | ✓ |
| Correction | ✓ | ✓ |
| Validation simple / contre-vérification (`recheck`) | ✓ | ✓ |
| Terminer le bilan (`submit`) | ✓ | ✓ |
| Rouvrir un bilan | ✓ | ✓ |
| Attribution (tableau complet), affectation des tâches | — | ✓ |
| Rouvrir un défaut, observations à l'assistant | — | ✓ |
| Statistiques, rapports centraux, entretiens | — | ✓ |
| Gérer les salariés et les comptes (`accounts-manage`) | — | ✓ |

Pour la V2 sans serveur ni comptes, ces droits deviennent un **mode d'usage** de l'appareil,
pas une sécurité (partie 12, point P8).

---

## 12. Contradictions et décisions à prendre

Chaque point est à valider avant l'étape concernée. Aucun n'est tranché dans ce document.

**P1 — Deux systèmes de notation coexistent.**
L'ancienne application (`app/quality-app.tsx`) note chaque tableau sur 100 par gravité.
Le parcours assistant récent n'utilise **jamais** cette note : il ne compte que les erreurs et
éléments. La consigne demande de porter les deux.
Choix : (a) porter les deux, la note restant calculée sans être montrée à l'assistant ;
(b) afficher aussi la note dans le bilan de l'assistant ; (c) garder seulement le comptage.

**P2 — Deux seuils différents.**
Entretien automatique à **≥ 7 erreurs** sur un tableau (actif), et alerte à **3 tableaux
consécutifs > 5 erreurs** (désactivée, test H26 en échec). Ces deux mécanismes concernent la
partie responsable. Proposition : n'en construire aucun maintenant et garder seulement le
comptage. À confirmer.

**P3 — L'assistant peut valider sa propre correction.**
La « validation simple » l'autorise (test `simple-defect-validation`), la « contre-vérification »
l'interdit. Avec un seul utilisateur par appareil, seule la validation simple est possible.
Proposition : garder la validation simple avec sa mention « contrôle indépendant non établi ».

**P4 — Attribution en tableau complet.**
En tableau complet, aucune affectation de tâche n'est créée à la création : une attribution
ne peut être « confirmée » qu'après une affectation ajoutée par le responsable. Sans elle,
tous les défauts sont comptés au réalisateur sans confirmation.
En mode séparé, seuls les défauts confirmés comptent. Et la note individuelle (partie 7)
exige toujours une confirmation. À confirmer : qui confirme l'attribution en V2, puisque
la partie responsable est repoussée ?

**P5 — Deux définitions de « avancement ».**
La barre du parcours compte « Non vérifié » comme renseigné (`controlEntries`). Le calcul
général (`resultProgress`, test « Saisir Non vérifié ne fait pas avancer le contrôle ») ne le
compte pas comme traité. Proposition : garder la règle du parcours pour la barre (le point a
reçu une réponse) et afficher le nombre de « Non vérifié » à part, comme avant.

**P6 — Noms des salariés et vie privée.**
L'ancien code enregistre le nom complet dans chaque défaut et affectation (`employeeName`).
La consigne V2 : code ou initiales, jamais obligatoirement le nom. Proposition : un seul champ
« code salarié » (ex. « TB-03 »), libre, nom facultatif jamais exporté par défaut.

**P7 — Moteur de programmes et mesures.**
`lib/inspection/*` contient un moteur complet (modèles, versions, dérogations, mesures
d'isolement, supervision, décision technique) que le parcours atelier n'utilise presque pas :
les 4 points sont facultatifs, sans mesure, et la continuité refuse les mesures.
La consigne dit « porter à l'identique ». Choix : (a) tout porter avec ses tests ;
(b) porter uniquement ce que le parcours atelier utilise (résultats, justification, journal,
avancement, bilan) et garder le reste dans `ancien/` pour plus tard. Recommandation : (b).

**P8 — Rôles sans comptes.**
Sans serveur, l'appareil ne peut pas vérifier qui est responsable. Proposition : une seule
personne par appareil, qui a les droits de l'assistant ; les actions du responsable ne sont
pas construites maintenant.

**P9 — Statistiques personnelles.**
Dans l'ancien code, l'assistant n'a pas accès aux statistiques. L'étape 4 prévoit des
« statistiques personnelles ». À préciser : statistiques de **mes vérifications** (tableaux
contrôlés, défauts trouvés) et non une note des salariés ?

**P10 — Photos.**
Deux réglages coexistent (3 000 px / qualité 0,9 dans l'ancienne application ;
2 400 px / 500 Kio dans la version cloud). La consigne retient 2 400 px / 500 Kio :
conforme à la version la plus récente.

**P11 — Messages d'erreur.**
Les erreurs de comptage de `lib/defect-counting.ts` sont écrites **en roumain seulement**.
En V2, tous les messages passeront par le dictionnaire FR/RO.

**P12 — Dictionnaire roumain.**
`lib/ro.json` contient environ 1 430 traductions, dont des doublons ne différant que par la
casse (ex. « ATELIER QUALITÉ » et « Atelier Qualité »). Il est indexé par la phrase française
complète. À garder tel quel pour l'étape 1, nettoyage plus tard.

---

### 12.1 Décisions retenues (28 novembre 2026)

Le technicien a demandé de suivre les recommandations. Pour P1, P4 et P9, qui n'en avaient
pas, le choix retenu est le plus prudent : aucune formule, aucun poids, aucun seuil changé.

| Point | Décision |
|---|---|
| P1 | (a) Porter la notation sur 100 à l'identique, avec ses tests. **Mis à jour le 29 novembre 2026 (D2–D3, partie 12.5) :** aucune note n'est affichée, ni pour le tableau ni pour un salarié ; on affiche un profil de gravité. La note reste calculée et testée pour la partie responsable. |
| P2 | Aucun entretien automatique ni alerte construit maintenant. Seul le comptage est gardé. Seuils inchangés et non réactivés. |
| P3 | Validation simple de sa propre correction, avec la mention « contrôle indépendant non établi ». Pas de contre-vérification. |
| P4 | Règle ancienne gardée : sans affectation, les erreurs sont comptées au réalisateur et l'attribution reste « en attente ». La confirmation (et donc la note individuelle) attend la partie responsable. |
| P5 | Barre : « Non vérifié » compte comme renseigné ; le nombre de « Non vérifié » est affiché à part. |
| P6 | Un champ « code salarié » obligatoire (ex. TB-03), nom facultatif, jamais exporté par défaut. |
| P7 | (b) Porter seulement ce que le parcours atelier utilise ; le reste de `lib/inspection/` reste dans `ancien/`. |
| P8 | Une personne par appareil, avec les droits de l'assistant. Actions du responsable non construites. |
| P9 | Statistiques personnelles = mes vérifications (tableaux contrôlés, défauts trouvés par catégorie, type et gravité, erreurs et éléments). Aucune note de salarié affichée. |
| P10 | Photos JPEG, côté maximal 2 400 px, plafond 500 Kio. |
| P11 | Tous les messages passent par le dictionnaire FR/RO. |
| P12 | `ro.json` repris tel quel à l'étape 1 ; nettoyage plus tard. |

### 12.2 Mise en œuvre de l'étape 2 (parcours assistant)

Règles portées à l'identique (code dans `src/controle/` et `src/dossiers/`, tests à côté) :
motif obligatoire pour toute correction, justification pour « Non applicable », motif pour
Matériel et Continuité « Non vérifié », journal jamais réécrit (limite 5 000), progression
qui compte « Non vérifié » comme renseigné, badges d'étape et leur ordre de priorité,
expression de refus des suffixes de révision, numéro de schéma comparé sans espaces ni
majuscules, deux salariés distincts en mode séparé.

Choix propres à la V2, sans effet sur une formule, un poids ou un seuil :

| Sujet | Ancienne version | V2 |
|---|---|---|
| « Non conforme » | Ouvre la fiche de défaut. | Étape 2 : description de l'écart. Depuis l'étape 3 : fiche de défaut, comme avant. |
| Salariés | Liste de noms gérée par le responsable. | Code libre (ex. TB-03), mis en majuscules ; codes déjà utilisés proposés. |
| Vérificateur | Compte connecté. | Code saisi à la création, retenu sur l'appareil. |
| Statuts « Terminé » | Après le bilan. | Viendront avec le bilan, à l'étape 3. |
| Tableaux fictifs de l'étape 1 | — | Retirés automatiquement au démarrage. |

### 12.3 Mise en œuvre de l'étape 3 (défauts et bilan)

Portés à l'identique, avec leurs tests : catalogue et fréquences (`src/defauts/catalogue.ts`),
notation sur 100 et contrôle des attributions (`src/notation/`, non affichée — P1),
comptage erreurs/éléments et totaux (`src/defauts/comptage.ts`), cycle Ouvert → À revérifier
→ Clôturé, « Critique ⇒ bloquant », validation simple de la dernière correction seulement,
défaut résolu = Clôturé + validation acceptée de la correction actuelle, bilan de fin et ses
réserves, observation distincte, reprise avec motif et versions (`src/bilan/bilan.ts`).

Choix propres à la V2, sans effet sur une formule, un poids ou un seuil :

| Sujet | Ancienne version | V2 |
|---|---|---|
| Attribution, tableau complet | Salarié laissé vide par l'assistant. | Réalisateur proposé, origine « À déterminer », non confirmée (décision P4). |
| Attribution, mode séparé | Zone obligatoire, salarié de la zone proposé. | Identique. Confirmation : partie responsable, plus tard. |
| Catégorie et type | Proposés selon le point. | Identiques, modifiables dans « Préciser la catégorie et le type ». |
| Contre-vérification par une autre personne, réouverture d'un défaut | Responsable. | Non construites (P3, P8). |
| Après le bilan | Modifications possibles, le bilan devient historique. | Consultation seule ; « Reprendre la vérification » (motif) pour modifier. |
| Entretien ≥ 7 erreurs, alertes | Responsable. | Non construits (P2). |
| Photos | 3 000 px / qualité 0,9 (local) ; 2 400 px / 500 Kio (cloud). | JPEG, 2 400 px au plus, 500 Kio au plus, qualité baissée puis taille réduite si besoin. |

### 12.4 Mise en œuvre de l'étape 4 (rapports, statistiques, sauvegarde)

Choix validés par le technicien le 29 novembre 2026 :

| Sujet | Choix |
|---|---|
| Rapport PDF | Mise en page dans l'application, puis « Imprimer → Enregistrer en PDF » du téléphone. Aucune dépendance. |
| Excel | Fichier `.xlsx` fabriqué avec la bibliothèque fflate (archive zip, ~30 Ko). Trois onglets : Synthèse, Contrôles, Défauts. |
| CSV | Une ligne par fiche de défaut, séparateur « ; », marque UTF-8 ; un texte commençant par = + - @ est neutralisé (protection contre les formules). |
| Statistiques | Mes vérifications : tableaux par statut, défauts par gravité, catégorie et type, résolus et ouverts. Aucune note de salarié (P9). |
| Partage | « Ajouter les tableaux absents » ; un tableau déjà présent n'est jamais modifié. « Remplacer » reste possible pour restaurer. |
| Rappel | Bandeau si aucune sauvegarde, si une vérification a été terminée depuis la dernière, ou si elle date de plus de 7 jours. |

### 12.5 Profil de gravité « au premier contrôle » (décisions du 29 novembre 2026)

Plan complet : [PLAN_NOTATION_ET_ERGONOMIE.md](PLAN_NOTATION_ET_ERGONOMIE.md).

| N° | Décision |
|---|---|
| D1 | Seuls les défauts du **premier contrôle** comptent dans ce qui est affiché « à l'arrivée ». Premier contrôle = jusqu'au premier bilan « Terminer la vérification » (le plus ancien). Chaque défaut est pris dans son état à cet instant (gravité, comptage). |
| D2 | **Aucune note sur 100 n'est affichée** (ni pour le tableau, ni pour un salarié). À la place, un **profil de gravité** : pour chaque gravité, le nombre de défauts et le nombre d'erreurs comptées, plus le total des éléments concernés. |
| D3 | `calculerNote` et `noteSalarie` restent dans le code, testées mais non affichées (porte ouverte pour la partie responsable). |
| D4 | Le comptage (erreurs, éléments) ne sert à calculer aucune note ; il s'affiche à côté de chaque gravité. |
| D5 | Aucun poids, aucune formule, aucun seuil ne change dans `notation.ts`. |

Mise en œuvre (étapes 4.1 et 4.2) :

- `src/notation/premier-controle.ts` recalcule le profil depuis les journaux, sans nouvelle
  donnée enregistrée et sans calculer de note. Une gravité absente ou inconnue compte
  « Majeur » (même règle que `calculerNote`). Avant tout bilan, le profil est **provisoire**
  (défauts actuels) ; ensuite il est **figé**. Les défauts constatés après le premier bilan
  sont affichés à part (« trouvés après le premier contrôle »), hors profil.
- Le bilan, le rapport imprimable et la feuille Synthèse d'Excel montrent deux blocs :
  **À l'arrivée (premier contrôle)** — tableau Critique, Majeur, Modéré, Mineur (toujours les
  quatre lignes, même à zéro) avec défauts et erreurs comptées, une ligne Total, puis les
  éléments concernés et les défauts bloquants ; et **Remise en conformité** — état actuel :
  résolus, ouverts, bloquants ouverts, délai moyen. Les colonnes du CSV et l'écran des
  statistiques ne changent pas.
- **Délai moyen de correction** (définition validée le 29 novembre 2026) : du constat d'un
  défaut jusqu'à la validation acceptée de sa correction actuelle (après un refus, la
  validation acceptée finale) ; moyenne sur les défauts résolus seulement ; en heures
  arrondies sous un jour, sinon en jours avec une décimale.
- Dans les réserves, un point « Non conforme » dont tous les défauts sont résolus porte la
  mention « défaut corrigé et validé ». Il reste une réserve (règle inchangée).
- À décider plus tard, non construit : « pas livrable » si un défaut Critique ou bloquant est
  ouvert ; indicateur unique comparable entre tableaux.

---

## 13. Les 38 tests en échec

Classement de l'audit (`audit/lot1a1/AUDIT_38_ECHECS.md`) : A bug démontré, B test dépassé,
C problème d'outil de test, D décision à prendre.

| Classe | Nombre | Tests | Sens |
|---|---:|---|---|
| A | 0 | — | Aucun bug de règle démontré. |
| B | 2 | H21 (`inspection-results`), H27 (`shared-incident`) | Le test cherche un texte exact ou un ordre de code qui a changé. |
| C | 35 | H01-H20, H22-H25, H28-H38 | L'outil de test plante avant les vérifications (JSON, CSS, IndexedDB, `useId`). |
| D | 1 | H26 (`quality-alerts-cloud`) | Alertes inter-tableaux désactivées : voir P2. |

Pour les 8 suites de référence de la consigne :

| Suite | État au dernier relevé |
|---|---|
| `defect-counting` | réussie |
| `employee-statistics` | réussie |
| `verification-finalisation` | réussie |
| `attribution-validation` | réussie |
| `inspection-results` | 5 échecs : H21 (B), H22-H25 (C) |
| `inspection-measurements` | 6 échecs (C), H11-H16 |
| `simple-defect-validation` | 2 échecs (C), H37-H38 ; le test métier SQLite réussit |
| `correction-feedback` | 7 échecs (C), H04-H10 : aucune règle vérifiée |

Ce que cela veut dire pour la V2 :
- Aucune contradiction **de règle** n'est révélée par les échecs, sauf H26 (P2).
- H21 confirme une règle à garder : les boutons de résultat ne doivent pas enregistrer
  directement un « Non conforme » sans formulaire ni un « Non vérifié » sans motif.
- Les tests d'interface (C) n'ont jamais vérifié leurs règles : non-perte de saisie en cas
  d'erreur, double clic ignoré, champs verrouillés pendant l'enregistrement. Ces règles seront
  réécrites et testées dans la V2.

---

## 14. Formats de données de l'ancienne version (résumé)

Pour mémoire ; la V2 aura son propre format, documenté à l'étape 1.

- **Dossier** : identifiant, projet, installation (titre), schéma (référence), réalisateur(s),
  vérificateur, programme figé, puis plusieurs journaux : résultats, mesures, défauts,
  affectations, appréciations visuelles, bilans.
- **Résultat** : point, version du programme, état, justification, commentaire, photo,
  défaut lié, motif de correction, date, auteur, type (initial / correction).
- **Défaut** : un événement par action (constat, correction, validation, réouverture,
  attribution, comptage), qui recopie l'état complet de la fiche. L'état actuel = dernier
  événement.
- **Bilan** : version, session, résumé figé (partie 9), date, auteur.
- **Sauvegarde** : ancien `.aqbackup` v2/v3 chiffré ; compatibilité non requise en V2.

---

## 15. Ce qui ne sera pas repris

Next/Vinext, Cloudflare Workers/D1/R2, Supabase, SQLite et lanceurs Windows, connexion
ChatGPT, route de traduction OpenAI, les cinq prototypes de synchronisation (on lit leurs
règles, on ne garde pas leur code réseau), les 61 composants `components/ui/`, les documents
« Lot ». Les mécanismes serveur (signatures, files de synchronisation, conflits de version
entre appareils, permissions vérifiées par serveur) n'ont pas d'équivalent sans serveur.
