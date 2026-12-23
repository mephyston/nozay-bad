# RF-BLK-006 : Le format du tournoi

## 1. Description et Objectif Métier

Le nombre d'équipes n'est connu qu'à 19h45, et le tournoi doit tenir entre 20h et 22h30 sur 7 terrains. La soirée est festive : chaque équipe doit jouer autant que possible, contre des équipes de son niveau, sans attendre les autres, et finir classée. Le format est unique, quel que soit le nombre d'équipes : une poule unique où les matchs s'enchaînent au fil des résultats jusqu'à l'heure des finales, puis des finales de classement. C'est le temps, et non un nombre de matchs fixé d'avance, qui borne la poule.

---

## 2. Domaine Fonctionnel

- **Domaine** : blackminton
- **Agrégat / Entité clé** : Tournoi, Poule, Appariement, Finale de classement
- **Statut** : Draft

---

## 3. Définition de la Règle Métier

**Poule unique.** Au lancement, les équipes qui comptent au moins un joueur présent entrent dans une poule unique, triées par force (RF-BLK-005). Ce rang de force est le dernier critère de classement.

**Appariement au fil des matchs.** Dès qu'un score est saisi, les équipes libres (ni en jeu, ni attendues sur un terrain) sont appariées, sans attendre les autres matchs :
- passe d'abord l'équipe qui a joué le moins de matchs (elle a attendu), puis la mieux classée ;
- chacune rencontre, parmi les équipes libres qu'elle n'a pas encore rencontrées, celle dont le rang au classement est le plus proche du sien (à égalité, la mieux classée). Les gagnants se retrouvent entre eux, les perdants aussi ;
- tant qu'une équipe n'a pas rencontré toute la poule, elle ne rejoue pas un adversaire déjà rencontré : sans adversaire inédit libre, elle attend ;
- une équipe qui a rencontré toute la poule rejoue plutôt que d'attendre : l'adversaire libre de rang le plus proche, le moins souvent rencontré ;
- au lancement, tout le monde est libre : 1ʳᵉ contre 2ᵉ, 3ᵉ contre 4ᵉ, et ainsi de suite.

Avec un nombre impair d'équipes, une équipe attend à chaque fois ; c'est elle qui passe en premier ensuite. Les écarts restent d'un match environ, et le classement se fait à la moyenne : un match de moins n'y fait ni perdre ni gagner.

**Classement de la poule**, mis à jour à chaque score, et affiché avec ses deux premiers critères :
1. le taux de victoires (victoires sur matchs joués) ;
2. le point-average : les points marqués moins les points encaissés ;
3. le rang de force au lancement.

Avant le premier match, le classement est celui de la force. Une équipe retirée passe en dernier.

**Heure des finales.** Réglage de la soirée (RF-BLK-001) ; vide, la fin du tournoi moins 20 minutes (22h10 pour un tournoi qui finit à 22h30). Pour que les finales partent à l'heure, aucun match de poule ne commence moins d'une durée de match avant elles (21h58 avec des matchs de 12 min) : un terrain libéré après reste vide, et les matchs appariés qui attendaient un terrain sont annulés. Les finales sont tirées dès que le dernier match de poule en cours a son score. L'organisateur peut aussi **lancer les finales maintenant** depuis l'admin : l'heure des finales devient celle du clic, avec le même effet.

**Finales de classement**, d'après le classement de la poule : 1ᵉʳ contre 2ᵉ pour la 1ʳᵉ place, 3ᵉ contre 4ᵉ pour la 3ᵉ, et ainsi de suite. Le gagnant de la finale du rang *r* est classé 2*r* − 1, le perdant 2*r*. Avec un nombre impair, la dernière équipe garde son rang sans finale ; une équipe retirée n'en joue pas et finit dernière. Ce sont les finales qui donnent le classement final.

**Estimation au lancement.** L'admin annonce à peu près combien de matchs chaque équipe jouera : (rotations avant le dernier match de poule) × (terrains occupés) × 2 × 90 % / équipes. Avec 7 terrains, de 20h à 21h58 et des matchs de 12 min (10 rotations) : environ 7 matchs pour 16 équipes, 9 pour 8 équipes.

**Lancement.** L'organisateur lance le tournoi depuis l'onglet Tournoi de l'admin : la poule et les premiers matchs sont créés. Les premiers prennent les terrains, les suivants attendent qu'un terrain se libère (RF-BLK-007). Ensuite, la composition des équipes n'affecte plus la poule. Une équipe retirée en cours de route n'est plus appariée, ses matchs joués comptent, ses matchs restants sont perdus 21-0.

---

## 4. Scénarios d'Acceptation (Gherkin)


**Le soir même.** Le tournoi ne se lance que le jour de la soirée (heure de Paris) : un lancement d'essai avant le jour J figerait les équipes, et un lancement ne se refait pas.

```gherkin
# language: fr

Fonctionnalité: Format du tournoi

  Scénario: Premiers matchs par force
    Étant donné 6 équipes triées par force de 1 à 6
    Quand le tournoi est lancé
    Alors les premiers matchs opposent 1-2, 3-4 et 5-6

  Scénario: Apparier sans attendre les autres matchs
    Étant donné 1 et 3 qui viennent de gagner, 2 et 4 qui viennent de perdre
    Et le match 5-6 encore en cours
    Quand les scores sont saisis
    Alors 1 rencontre 3 et 2 rencontre 4 aussitôt

  Scénario: Pas de revanche tant qu'il reste des adversaires inédits
    Étant donné 1 et 2 libres, qui se sont déjà rencontrées
    Et 3 et 4 encore en jeu
    Alors 1 et 2 attendent

  Scénario: Revanche de même niveau quand tout le monde a été rencontré
    Étant donné 4 équipes qui se sont toutes rencontrées
    Quand elles sont libres
    Alors le 1ᵉʳ rejoue le 2ᵉ et le 3ᵉ rejoue le 4ᵉ

  Scénario: Classement à la moyenne
    Étant donné une équipe à 2 victoires sur 3 matchs et une autre à 2 victoires sur 2
    Alors l'équipe à 2 sur 2 est classée devant

  Scénario: Départage au point-average
    Étant donné deux équipes à 2 victoires sur 3 matchs
    Et des point-averages de +18 et +2
    Alors l'équipe à +18 est classée devant

  Scénario: Plus de match de poule à l'approche des finales
    Étant donné un tournoi de 20h à 22h30 et des matchs de 12 min
    Quand un terrain se libère à 22h05
    Alors aucun match de poule n'y commence
    Et les matchs de poule qui attendaient un terrain sont annulés

  Scénario: Lancer les finales maintenant
    Étant donné deux matchs de poule en cours à 20h30
    Quand l'organisateur lance les finales maintenant
    Alors plus aucun match de poule n'est apparié
    Et les finales sont tirées quand les deux matchs ont leur score

  Scénario: Finales de classement
    Étant donné une poule de 6 équipes dont la 2ᵉ est retirée
    Quand les finales sont tirées
    Alors le 1ᵉʳ rencontre le 3ᵉ et le 4ᵉ rencontre le 5ᵉ
    Et le 6ᵉ garde son rang, l'équipe retirée finit dernière
```
