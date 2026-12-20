# RF-BLK-007 : Matchs, scores et suivi en direct

## 1. Description et Objectif Métier

Pendant le tournoi, les organisateurs doivent savoir à chaque instant quel match envoyer sur quel terrain, et les joueurs où et quand ils jouent. La saisie du score final suffit à faire avancer le planning. Un écran projeté dans le gymnase fait partie de l'ambiance.

---

## 2. Domaine Fonctionnel

- **Domaine** : blackminton
- **Agrégat / Entité clé** : Match
- **Statut** : Draft

---

## 3. Définition de la Règle Métier

**Planning.** L'outil attribue à chaque match un terrain et une rotation. Il fait jouer d'abord les matchs dont les deux équipes sont libres, en évitant autant que possible qu'une équipe joue deux rotations de suite. Les matchs d'un tour n'entrent au planning qu'une fois tous les scores du tour précédent saisis : c'est alors que le tour est tiré (RF-BLK-006). Les finales de classement suivent le dernier tour.

**Match en 21 points.** Le premier à 21 gagne. Le changement de joueurs tous les 7 points (un simple jusqu'à 7, un double jusqu'à 14, un double jusqu'à 21) est annoncé en début de soirée et n'est pas suivi par l'outil.

**Saisie du score.** Seuls les organisateurs saisissent, depuis l'admin, le score final de chaque match. Un score valide a un vainqueur à 21 et un perdant entre 0 et 20. La saisie libère le terrain : le match suivant s'y affiche. Un organisateur corrige un score tant que le tour suivant qui en dépend n'a pas commencé.

**Match non joué.** Une équipe retirée perd ses matchs restants 21-0, et ce score est saisi par l'outil.

**Suivi public sur le portail**, en lecture seule, sans connexion :
- les terrains : le match en cours et le suivant, terrain par terrain ;
- les poules : le classement de A et de B, mis à jour à chaque score ;
- les tours : les matchs et les scores, tour par tour ;
- les finales : les rencontres de classement, puis le classement final ;
- pour un joueur connecté, son équipe est mise en évidence.

Il n'affiche que les noms d'équipe.

**Écran projeté.** La page `/ecran` du portail est en plein écran, sur fond sombre, avec de gros caractères. Elle fait défiler seule les vues terrains, poules, tours et finales, et se met à jour toutes les 15 s, sans aucune action.

---

## 4. Scénarios d'Acceptation (Gherkin)

```gherkin
# language: fr

Fonctionnalité: Matchs et suivi du tournoi

  Scénario: Saisir un score libère le terrain
    Étant donné le match « Les Fluos » contre « Équipe 3 » en cours sur le terrain 3
    Quand l'organisateur saisit 21-17
    Alors « Les Fluos » sont vainqueurs
    Et le match suivant du planning s'affiche sur le terrain 3

  Scénario: Score invalide
    Quand l'organisateur saisit 21-21
    Alors le score est refusé avec « Un match se gagne à 21, le perdant a moins de 21 »

  Scénario: Le tour suivant attend le précédent
    Étant donné un match du tour 3 encore en cours
    Alors aucun match du tour 4 n'est au planning

  Scénario: Le suivi public ne montre pas les joueurs
    Quand un visiteur non connecté ouvre le suivi des poules
    Alors il voit les noms d'équipe et les scores
    Et aucun nom de joueur

  Scénario: L'écran projeté se met à jour seul
    Étant donné l'écran projeté ouvert
    Quand l'organisateur saisit un score
    Alors l'écran l'affiche dans les 15 s, sans action
```
