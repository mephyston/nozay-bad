# RF-BLK-006 : Le format du tournoi

## 1. Description et Objectif Métier

Le nombre d'équipes n'est connu qu'à 19h45, et le tournoi doit tenir entre 20h et 22h30 sur 7 terrains. La soirée est festive : chaque équipe doit jouer autant que possible, contre des équipes de son niveau, et finir classée. Le format est unique, quel que soit le nombre d'équipes : deux poules qui s'affrontent, des tours tirés au fil des résultats, puis des finales de classement. L'outil calcule combien de tours tiennent dans le temps.

---

## 2. Domaine Fonctionnel

- **Domaine** : blackminton
- **Agrégat / Entité clé** : Tournoi, Poule, Tour, Finale de classement
- **Statut** : Draft

---

## 3. Définition de la Règle Métier

**Deux poules.** Au lancement, les équipes sont triées par force (RF-BLK-005), puis distribuées en serpentin entre la poule A et la poule B : 1ʳᵉ en A, 2ᵉ et 3ᵉ en B, 4ᵉ et 5ᵉ en A, etc. Avec un nombre impair, la poule A compte une équipe de plus. Une équipe ne rencontre que les équipes de la poule d'en face, jamais deux fois la même.

**Tours.** À chaque tour, chaque équipe joue un match, sauf l'équipe au repos.
- **Premier tour** : les équipes de A, de la plus forte à la plus faible, rencontrent les équipes de B dans le même ordre.
- **Tours suivants** : le tour est tiré dès que tous les scores du tour précédent sont saisis. Les équipes de A, dans l'ordre de leur classement, rencontrent chacune l'équipe de B la mieux classée encore libre qu'elles n'ont pas déjà rencontrée. Les gagnants se retrouvent ainsi entre eux, les perdants aussi, et les écarts de niveau se resserrent de tour en tour.

**Repos.** Avec un nombre impair d'équipes, une équipe de A est au repos à chaque tour : la moins bien classée de celles qui n'ont pas encore eu de repos, jamais deux fois la même tant que toutes n'en ont pas eu un. Le repos ne donne ni victoire ni points : le classement se fait à la moyenne, et une équipe qui a joué un match de moins n'y perd ni n'y gagne.

**Classement de poule**, mis à jour à chaque score :
1. le taux de victoires (victoires sur matchs joués) ;
2. la différence de points par match joué ;
3. le rang de force au lancement.

Deux équipes d'une même poule ne se rencontrent jamais : il n'y a pas de confrontation directe pour les départager. Avant le premier match, le classement est celui de la force. Une équipe retirée passe en dernier.

**Finales de classement.** Après le dernier tour, le 1ᵉʳ de A rencontre le 1ᵉʳ de B, le 2ᵉ de A le 2ᵉ de B, et ainsi de suite. Le gagnant de la finale du rang *r* est classé 2*r* − 1, le perdant 2*r*. Avec un nombre impair, la dernière équipe de A, sans adversaire, est classée dernière. Ce sont les finales qui donnent le classement final de toutes les équipes.

**Nombre de tours.** Un tour de *n* équipes compte ⌊*n*/2⌋ matchs ; il prend autant de rotations qu'il faut pour les jouer sur les terrains (⌈matchs / terrains⌉). Les finales aussi. La capacité est la durée du tournoi divisée par la durée d'un match, arrondie à l'entier inférieur : 150 min / 12 min = 12 rotations. L'outil propose le plus grand nombre de tours qui laisse la place aux finales, sans dépasser la taille de la poule B (au-delà, une équipe devrait rejouer un adversaire). L'organisateur peut le baisser ou le relever dans cette limite, jusqu'au tirage du dernier tour.

> Exemples, 7 terrains, 12 rotations :
> - 12 équipes : 6 matchs par tour, 1 rotation par tour ; 6 tours (toutes les équipes d'en face rencontrées) + 1 rotation de finales = 7 rotations, chaque équipe joue 7 matchs ;
> - 16 équipes : 8 matchs par tour, 2 rotations par tour ; 5 tours (10 rotations) + 2 rotations de finales = 12, chaque équipe joue 6 matchs ;
> - 9 équipes : 5 en A, 4 en B, 4 matchs par tour et une équipe au repos ; 4 tours au plus (taille de B) + 1 rotation de finales.

**Lancement.** L'organisateur lance le tournoi depuis l'onglet Tournoi de l'admin : les équipes qui comptent au moins un joueur présent sont engagées, les poules et le premier tour sont créés. Les premiers matchs du tour prennent les terrains ; les suivants attendent qu'un terrain se libère. Ensuite, la composition des équipes n'affecte plus les poules. Une équipe retirée en cours de route n'est plus tirée dans les tours suivants, ses matchs déjà joués comptent, et sa finale de classement est perdue 21-0.

---

## 4. Scénarios d'Acceptation (Gherkin)

```gherkin
# language: fr

Fonctionnalité: Format du tournoi

  Scénario: Répartition en serpentin
    Étant donné 8 équipes triées par force de 1 à 8
    Quand le tournoi est lancé
    Alors la poule A reçoit les équipes 1, 4, 5 et 8
    Et la poule B reçoit les équipes 2, 3, 6 et 7

  Scénario: Premier tour par force
    Étant donné la poule A (1, 4, 5, 8) et la poule B (2, 3, 6, 7)
    Quand le tournoi est lancé
    Alors le premier tour oppose 1-2, 4-3, 5-6 et 8-7

  Scénario: Les gagnants se rencontrent entre eux
    Étant donné un premier tour terminé
    Et A1 et B3 ont gagné, A2 et B1 ont perdu
    Quand le deuxième tour est tiré
    Alors A1 rencontre B3
    Et A2 rencontre B1, si elles ne se sont pas déjà rencontrées

  Scénario: Jamais deux fois le même adversaire
    Étant donné A1 qui a déjà rencontré B1
    Et A1 et B1 en tête de leur poule
    Quand le tour suivant est tiré
    Alors A1 rencontre la meilleure équipe de B qu'elle n'a pas encore jouée

  Scénario: Le tour suivant attend le dernier score
    Étant donné un tour dont un match n'a pas de score
    Alors le tour suivant n'est pas tiré

  Scénario: Repos tournant
    Étant donné 9 équipes, 5 en A et 4 en B
    Quand les tours sont tirés
    Alors une équipe de A est au repos à chaque tour
    Et aucune n'est au repos deux fois avant que toutes l'aient été

  Scénario: Classement à la moyenne
    Étant donné une équipe à 2 victoires sur 3 matchs et une autre à 2 victoires sur 2
    Alors l'équipe à 2 sur 2 est classée devant

  Scénario: Départage à la différence de points
    Étant donné deux équipes d'une poule à 2 victoires sur 3 matchs chacune
    Et des différences de points de +15 et +9
    Alors l'équipe à +15 est classée devant

  Scénario: Nombre de tours proposé
    Étant donné 16 équipes, 7 terrains, 150 min et des matchs de 12 min
    Quand le tournoi est lancé
    Alors l'outil propose 5 tours puis les finales, soit 12 rotations

  Scénario: Pas plus de tours que d'adversaires
    Étant donné 8 équipes, 4 dans chaque poule
    Alors l'outil propose 4 tours au plus

  Scénario: Finales de classement
    Étant donné le dernier tour terminé
    Quand les finales sont tirées
    Alors le 1ᵉʳ de A rencontre le 1ᵉʳ de B, le 2ᵉ de A le 2ᵉ de B, et ainsi de suite
    Et le gagnant de la finale des 2ᵉˢ est classé 3ᵉ, le perdant 4ᵉ
```
