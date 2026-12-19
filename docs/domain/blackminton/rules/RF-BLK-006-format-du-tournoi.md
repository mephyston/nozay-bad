# RF-BLK-006 : Le format du tournoi

## 1. Description et Objectif Métier

Le nombre d'équipes n'est connu qu'à 19h45, et le tournoi doit tenir entre 20h et 22h30 sur 7 terrains. L'outil calcule les formats qui tiennent dans ce temps et l'organisateur en choisit un. Le format suit une phase de poules puis une phase finale où personne n'est éliminé.

---

## 2. Domaine Fonctionnel

- **Domaine** : blackminton
- **Agrégat / Entité clé** : Format, Poule, Tableau
- **Statut** : Draft

---

## 3. Définition de la Règle Métier

**Capacité.** Le nombre de rotations disponibles est la durée du tournoi divisée par la durée d'un match, arrondie à l'entier inférieur : 150 min / 12 min = 12 rotations. Une rotation joue au plus autant de matchs qu'il y a de terrains, et une équipe ne joue qu'un match par rotation.

**Variables d'un format :**
- la taille des poules : 3, 4 ou 5 équipes, les poules d'une même phase ne différant que d'une équipe au plus ;
- le nombre de phases de poules : 1, ou 2 si le tournoi compte 8 équipes ou moins ;
- la phase finale : classement complet, où chaque tour se joue entre toutes les équipes du tableau, ou classement partiel, où seules les places du podium se disputent jusqu'au bout.

**Proposition.** L'outil estime le nombre de rotations de chaque format possible, en tenant compte des terrains et du repos imposé entre deux tours. Il ne propose que les formats qui tiennent dans la capacité. Celui qu'il met en avant donne le plus de matchs à l'équipe qui en joue le moins, puis finit le plus tôt. L'organisateur choisit, et le format est figé au lancement du tournoi.

> Exemple. 16 équipes : 4 poules de 4 (24 matchs, 4 rotations), puis deux tableaux de 8 en classement complet (3 tours de 4 matchs par tableau, soit 8 matchs par tour sur 7 terrains, donc 2 rotations par tour : 6 rotations). Total : 10 rotations sur 12, chaque équipe joue 6 matchs.

**Répartition dans les poules.** Les équipes sont triées par force (RF-BLK-005), puis distribuées en serpentin : 1ʳᵉ dans la poule A, 2ᵉ dans la B…, puis retour de la dernière poule vers la A.

**Classement de poule :**
1. le nombre de victoires ;
2. la différence de points (points marqués moins points encaissés) ;
3. la confrontation directe entre les équipes encore à égalité, si elles ne sont que deux ;
4. le tirage au sort par l'organisateur.

**Deuxième phase de poules : poules de niveau.** Si elle est choisie, toutes les équipes sont classées à l'issue de la première phase, par rang dans leur poule, puis à la différence de points. Ce classement est coupé dans l'ordre :
- la moitié haute forme la **poule haute** ;
- le reste forme la **poule basse** ;
- avec un nombre impair, la poule haute prend une équipe de plus.

Deux équipes qui se sont déjà rencontrées en première phase rejouent : la deuxième phase sert à jouer davantage, et ses matchs seuls comptent pour son classement.

**Phase finale.** Après deux phases de poules, la poule haute alimente le tableau des gagnants et la poule basse celui des perdants. Après une seule phase, dans chaque poule, la première moitié (arrondie au supérieur) va au tableau des gagnants, le reste au tableau des perdants. Le placement dans les tableaux suit le rang de poule, puis la différence de points. Quand l'effectif d'un tableau n'est pas une puissance de 2, les mieux placés sont exemptés du premier tour. Chaque tour fait jouer les gagnants entre eux et les perdants entre eux, pour donner un classement final de tous.

**Lancement.** L'organisateur lance le tournoi : les poules et le premier tour du planning sont créés. Ensuite, la composition des équipes n'affecte plus le format. Retirer une équipe en cours de route lui fait perdre ses matchs restants 21-0.

---

## 4. Scénarios d'Acceptation (Gherkin)

```gherkin
# language: fr

Fonctionnalité: Choix du format du tournoi

  Scénario: Proposer un format qui tient dans le temps
    Étant donné 16 équipes, 7 terrains, 150 min et des matchs de 12 min
    Quand l'organisateur demande les formats possibles
    Alors l'outil met en avant 4 poules de 4 puis deux tableaux de 8 en classement complet
    Et annonce 10 rotations, avec une fin estimée à 22h

  Scénario: Écarter un format trop long
    Étant donné 28 équipes et 12 rotations disponibles
    Quand l'outil calcule les formats
    Alors aucun format en classement complet sur deux tableaux de 14 n'est proposé

  Scénario: Deuxième phase de poules pour un petit effectif
    Étant donné 6 équipes
    Quand l'organisateur demande les formats possibles
    Alors un format à deux phases de poules fait partie des propositions

  Scénario: Poules de niveau en deuxième phase
    Étant donné 8 équipes en 2 poules de 4, A et B, après la première phase
    Quand la deuxième phase est lancée
    Alors la poule haute réunit A1, A2, B1 et B2
    Et la poule basse réunit A3, A4, B3 et B4
    Et A1 et A2 se rencontrent à nouveau

  Scénario: Nombre impair en deuxième phase
    Étant donné 7 équipes après la première phase
    Quand la deuxième phase est lancée
    Alors la poule haute compte 4 équipes et la poule basse 3

  Scénario: Les poules de niveau alimentent les tableaux
    Étant donné une deuxième phase terminée
    Alors les équipes de la poule haute entrent dans le tableau des gagnants
    Et celles de la poule basse dans le tableau des perdants

  Scénario: Répartition en serpentin
    Étant donné 8 équipes triées par force de 1 à 8 et 2 poules
    Quand le tournoi est lancé
    Alors la poule A reçoit les équipes 1, 4, 5 et 8
    Et la poule B reçoit les équipes 2, 3, 6 et 7

  Scénario: Départage à la différence de points
    Étant donné deux équipes d'une poule à 2 victoires chacune
    Et des différences de points de +15 et +9
    Alors l'équipe à +15 est classée devant

  Scénario: Exemption en tableau
    Étant donné un tableau des gagnants de 6 équipes
    Alors les 2 mieux placées sont exemptées du premier tour
```
