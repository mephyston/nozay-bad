# RF-BLK-005 : Formation des équipes par l'organisateur

## 1. Description et Objectif Métier

À la limite sur place (19h45), l'organisateur place les joueurs en recherche d'équipe et règle le sort des équipes trop petites. La soirée est festive : des équipes mélangées et de force comparable valent mieux que des équipes par niveau.

---

## 2. Domaine Fonctionnel

- **Domaine** : blackminton
- **Agrégat / Entité clé** : Équipe
- **Statut** : Draft

---

## 3. Définition de la Règle Métier

**Qui compte.** Seuls les joueurs présents, c'est-à-dire payés ou offerts (RF-BLK-004), inscrits au tournoi, entrent dans la formation. Un absent reste inscrit mais n'est placé nulle part.

**Valeur d'un niveau.** Débutant = 1, intermédiaire = 2, confirmé = 3. La force d'une équipe est la moyenne des valeurs de ses joueurs présents.

**Proposition de l'outil**, dans cet ordre :
1. **Compléter.** Les équipes complétables de moins de 3 joueurs présents reçoivent des joueurs en recherche d'équipe, en commençant par l'équipe la plus faible, jusqu'à 3 joueurs. Celles de 3 à 5 joueurs ne sont complétées que s'il reste des joueurs une fois l'étape 2 faite.
2. **Former.** Les joueurs restants forment des équipes de 4. S'il en reste 3, ils forment une équipe de 3. S'il en reste 1 ou 2, ils complètent des équipes formées jusqu'à 5. Les forces des équipes formées sont aussi proches que possible, avec un confirmé au plus par équipe tant que c'est possible.
3. **Signaler** les équipes non complétables de moins de 3 joueurs présents : l'organisateur les complète à la main, les fusionne avec une autre ou les retire du tournoi.

Les équipes formées reçoivent un nom provisoire, « Équipe 1 », « Équipe 2 »…, que l'organisateur peut changer. Avant le lancement, il désigne un capitaine adulte dans chaque équipe qui n'en a pas (RF-BLK-003).

**L'organisateur décide.** La proposition s'affiche avant d'être appliquée. L'organisateur peut déplacer un joueur, relancer la proposition ou l'appliquer. Après application, il peut encore déplacer des joueurs tant que le tournoi n'a pas commencé (RF-BLK-006).

**Arrivées tardives.** Un joueur arrivé après la formation est ajouté à la main à une équipe de moins de 6 joueurs.

---

## 4. Scénarios d'Acceptation (Gherkin)

```gherkin
# language: fr

Fonctionnalité: Formation des équipes

  Scénario: Compléter une équipe trop petite
    Étant donné « Les Fluos », complétable, avec 2 joueurs présents
    Et 9 joueurs présents en recherche d'équipe
    Quand l'organisateur lance la proposition
    Alors « Les Fluos » reçoivent 1 joueur
    Et les 8 autres forment 2 équipes de 4

  Scénario: Équilibrer les équipes formées
    Étant donné 8 joueurs en recherche d'équipe : 2 confirmés, 2 intermédiaires et 4 débutants
    Quand l'organisateur lance la proposition
    Alors 2 équipes de 4 sont proposées, chacune avec 1 confirmé, 1 intermédiaire et 2 débutants

  Scénario: Les absents ne sont pas placés
    Étant donné un joueur en recherche d'équipe qui n'a pas payé
    Quand l'organisateur lance la proposition
    Alors ce joueur n'est placé dans aucune équipe

  Scénario: Une équipe non complétable trop petite est signalée
    Étant donné « Les Ombres », non complétable, avec 2 joueurs présents
    Quand l'organisateur lance la proposition
    Alors « Les Ombres » sont signalées comme incomplètes
    Et aucun joueur ne leur est ajouté d'office

  Scénario: La proposition n'est rien tant qu'elle n'est pas appliquée
    Quand l'organisateur lance la proposition puis quitte l'écran sans l'appliquer
    Alors aucune équipe n'est modifiée
```
