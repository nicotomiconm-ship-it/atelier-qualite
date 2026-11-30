# Gravité conseillée par type de défaut — ÉBAUCHE

> **Statut : ébauche, non validée.** À relire et valider par le technicien qualité et par son
> collègue (sécurité électrique) avant de la considérer comme définitive.

## À quoi sert cette table

Dans le formulaire « Nouveau défaut », sous les quatre boutons de gravité, l'application affiche
« Conseillée pour ce type : … » selon le type de défaut choisi. Le but est que deux
vérificateurs choisissent la même gravité pour le même défaut.

Règles :
- le conseil est **un texte seulement** : aucune gravité n'est présélectionnée, le vérificateur
  choisit toujours lui-même ;
- le conseil ne modifie jamais la gravité enregistrée ;
- pas de conseil pour « Autre défaut ».

La table est dans le code : `src/defauts/catalogue.ts` (`graviteConseillee`). Toute
modification de cette page doit être reportée là, et inversement.

## Exemples par niveau (lien « Aide »)

| Gravité | Exemple |
|---|---|
| Critique | Risque pour les personnes ou le matériel à la mise sous tension. |
| Majeur | Le tableau ne fonctionne pas ou fonctionne mal. |
| Modéré | Ça fonctionne, mais il faut reprendre le travail. |
| Mineur | Repérage, étiquette, rangement, documentation. |

Rappel : un défaut Critique est toujours bloquant.

## Table type → gravité conseillée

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

## Validation

| Relu par | Date | Remarques |
|---|---|---|
| Technicien qualité | | |
| Collègue (sécurité électrique) | | |
