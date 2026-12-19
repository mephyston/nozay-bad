# RF-BLK-003 : Les équipes

## 1. Description et Objectif Métier

Le tournoi se joue par équipes de 3 à 6 joueurs. Les joueurs qui se connaissent montent leur équipe autour d'un capitaine. Les autres laissent l'organisateur les placer. L'équipe se construit à distance, chacun rejoignant avec un code, sans que le capitaine ait à saisir les coordonnées de tout le monde.

---

## 2. Domaine Fonctionnel

- **Domaine** : blackminton
- **Agrégat / Entité clé** : Équipe
- **Statut** : Draft

---

## 3. Définition de la Règle Métier

**Taille.** Une équipe compte de 3 à 6 joueurs inscrits au tournoi (formule « Tournoi » ou « Les deux »). Il n'y a aucun quota de femmes, d'hommes ou d'enfants. Une équipe de moins de 3 joueurs peut exister pendant les inscriptions, mais doit être complète au lancement du tournoi (RF-BLK-005). Une 7ᵉ adhésion est refusée.

**Créer une équipe.** Un joueur adulte qui s'inscrit lui-même au tournoi peut créer une équipe. Il en devient le capitaine et reçoit un code d'équipe de 6 caractères à partager. Il choisit le nom (30 caractères au plus), et indique si l'équipe est complétable.

**Rejoindre une équipe.** Un joueur adulte qui s'inscrit lui-même saisit le code d'équipe. Un adulte ajouté par un autre peut le faire ensuite depuis son propre accès. Un mineur ne rejoint que l'équipe de son inscripteur.

**Le capitaine** :
- renomme l'équipe ;
- retire un joueur, qui passe en recherche d'équipe ;
- passe le capitanat à un autre adulte de l'équipe ;
- régénère le code, ce qui invalide l'ancien.

**Départ du capitaine.** S'il annule ou quitte l'équipe, il doit d'abord passer le capitanat. À défaut, le capitanat revient à l'adulte inscrit le plus tôt dans l'équipe. Une équipe sans adulte est dissoute, et ses joueurs passent en recherche d'équipe.

**Noms d'équipe.** Les noms sont affichés en public pendant la soirée. L'organisateur peut renommer n'importe quelle équipe. Deux équipes d'une même soirée ne portent pas le même nom.

**Visibilité.** La composition d'une équipe, avec le prénom et l'initiale du nom, n'est visible que par ses membres et par les organisateurs.

**Après la clôture.** Seul un organisateur modifie les équipes.

---

## 4. Scénarios d'Acceptation (Gherkin)

```gherkin
# language: fr

Fonctionnalité: Équipes de la soirée blackminton

  Scénario: Créer une équipe
    Quand Marc s'inscrit au tournoi et crée l'équipe « Les Fluos », complétable
    Alors Marc est capitaine des « Fluos »
    Et il reçoit un code d'équipe à partager

  Scénario: Rejoindre avec un code
    Étant donné l'équipe « Les Fluos » avec 2 joueurs et le code K7P2QX
    Quand Sophie s'inscrit au tournoi avec le code K7P2QX
    Alors Sophie fait partie des « Fluos »

  Scénario: Équipe pleine
    Étant donné l'équipe « Les Fluos » avec 6 joueurs
    Quand un joueur saisit son code
    Alors il est refusé avec « Cette équipe est complète »

  Scénario: Un joueur « Jeu libre » n'entre pas dans une équipe
    Quand un joueur inscrit au seul jeu libre saisit un code d'équipe
    Alors il est refusé avec « Le jeu libre ne se joue pas en équipe »

  Scénario: Le capitaine annule sans passer le capitanat
    Étant donné Marc, capitaine des « Fluos », avec Sophie inscrite avant Paul
    Quand Marc annule son inscription
    Alors Sophie devient capitaine des « Fluos »

  Scénario: Un mineur ne peut pas devenir capitaine
    Étant donné une équipe dont le capitaine part et où ne reste que Jade, mineure
    Alors l'équipe est dissoute
    Et Jade passe en recherche d'équipe

  Scénario: Nom déjà pris
    Étant donné une équipe « Les Fluos » dans la soirée
    Quand un capitaine nomme son équipe « les fluos »
    Alors le nom est refusé avec « Ce nom est déjà pris »
```
