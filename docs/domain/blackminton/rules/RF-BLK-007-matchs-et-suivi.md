# RF-BLK-007 : Matchs, scores et suivi en direct

## 1. Description et Objectif Métier

Pendant le tournoi, les organisateurs doivent savoir à chaque instant quel match envoyer sur quel terrain, et les joueurs où et quand ils jouent. La saisie du score final suffit à faire avancer le planning. Un écran de direct projeté dans le gymnase fait partie de l'ambiance.

---

## 2. Domaine Fonctionnel

- **Domaine** : blackminton
- **Agrégat / Entité clé** : Match
- **Statut** : Draft

---

## 3. Définition de la Règle Métier

**File des terrains.** Un match apparié (RF-BLK-006) prend aussitôt un terrain libre. Sinon il est **à suivre**, sans numéro de terrain : le premier terrain libéré revient au match qui attend depuis le plus longtemps, dans l'ordre d'appariement. Passé l'heure du dernier match de poule, un terrain libéré ne prend plus qu'une finale.

**Match en 21 points.** Le premier à 21 gagne. Le changement de joueurs tous les 7 points (un simple jusqu'à 7, un double jusqu'à 14, un double jusqu'à 21) est annoncé en début de soirée et n'est pas suivi par l'outil.

**Saisie du score.** Seuls les organisateurs saisissent, depuis l'admin, le score final de chaque match. Un score valide a un vainqueur à 21 et un perdant entre 0 et 20. La saisie libère le terrain et apparie les équipes redevenues libres. Un score se corrige à tout moment : le classement se recalcule, les appariements déjà faits restent.

**Chronomètre de la table de marque.** Dans l'onglet Tournoi de l'admin, chaque match sur un terrain affiche depuis combien de temps il l'a reçu. Passé la durée d'un match (réglage de la soirée), le chronomètre passe en orange : l'équipe aurait dû venir donner son score. Cinq minutes plus tard, il passe en rouge : l'organisateur va la chercher. Le portail et l'écran de direct ne l'affichent pas.

**Match non joué.** Une équipe retirée perd ses matchs restants 21-0, et ce score est saisi par l'outil.

**Suivi public sur le portail** (`/tournoi`), en lecture seule, sans connexion :
- sur les terrains : les matchs en cours, terrain par terrain ;
- à suivre : les matchs appariés qui attendent un terrain, sans numéro ;
- les résultats, le plus récent en haut ;
- le temps restant avant les finales ;
- le classement de la poule (victoires, taux de victoires, point-average), puis les finales et le classement final, médailles aux trois premiers ;
- pour un joueur connecté, son équipe est mise en évidence, avec son rang, son prochain adversaire et son terrain dès qu'il est connu.

Il n'affiche que les noms d'équipe.

**Écran de direct.** La page `/direct` du portail (`/live` et `/ecran` y mènent) est en plein écran, sur fond sombre, avec les plus gros caractères qui tiennent dans la hauteur de l'écran ; elle ne montre que les derniers résultats, autant que de matchs sur les terrains et à suivre, et le classement sur deux colonnes au-delà de 8 équipes. Une fois les finales jouées, il ne montre plus que le classement final, médailles d'or, d'argent et de bronze aux trois premiers ; s'il dépasse la hauteur de l'écran, il défile seul, marque une pause en bas, puis repart du haut. Sa vue principale montre les matchs sur les terrains, à suivre, les derniers résultats et le compte à rebours avant les finales ; elle alterne toutes les 20 s avec le classement, puis les finales. Elle se met à jour toutes les 5 s, sans aucune action.

**Appel des matchs.** Chaque match qui reçoit un terrain est appelé : sur l'écran de direct, un grand bandeau « Terrain 3 : Les Comètes contre Bad Guys » couvre la vue pendant 20 s ; dans l'onglet Tournoi de l'admin, il entre dans le bloc « À appeler » jusqu'à ce que l'organisateur au micro le marque « Appelé » (un état de son navigateur seulement). Un bouton « Actualiser » relit le tournoi, pour voir les matchs suivants quand un autre organisateur a saisi un score.

---

## 4. Scénarios d'Acceptation (Gherkin)

```gherkin
# language: fr

Fonctionnalité: Matchs et suivi du tournoi

  Scénario: Un match à suivre prend le premier terrain libéré
    Étant donné 2 terrains occupés et deux matchs à suivre
    Quand l'organisateur saisit le score du match du terrain 2
    Alors le plus ancien match à suivre passe sur le terrain 2

  Scénario: Score invalide
    Quand l'organisateur saisit 21-21
    Alors le score est refusé avec « Un match se gagne à 21, le perdant a moins de 21 »

  Scénario: Correction à tout moment
    Étant donné un score saisi et des matchs appariés depuis
    Quand l'organisateur corrige ce score
    Alors le nouveau score est retenu et les matchs appariés restent

  Scénario: Le suivi public ne montre pas les joueurs
    Quand un visiteur non connecté ouvre le suivi du tournoi
    Alors il voit les noms d'équipe et les scores
    Et aucun nom de joueur

  Scénario: Le joueur voit son prochain terrain
    Étant donné un joueur connecté dont l'équipe a un match à suivre
    Quand un terrain se libère pour ce match
    Alors le suivi lui affiche le numéro du terrain

  Scénario: L'écran de direct se met à jour seul
    Étant donné l'écran de direct ouvert
    Quand l'organisateur saisit un score
    Alors l'écran l'affiche dans les 5 s, sans action

  Scénario: Appel d'un match
    Étant donné un match à suivre
    Quand le terrain 3 se libère pour lui
    Alors l'écran de direct affiche « Terrain 3 » et les deux équipes en grand pendant 20 s
    Et l'admin le liste « À appeler » jusqu'à ce qu'il soit marqué « Appelé »
```
