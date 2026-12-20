# RF-BLK-003 : Les équipes

## 1. Description et Objectif Métier

Le tournoi se joue par équipes de 3 à 6 joueurs. Les joueurs qui se connaissent montent leur équipe à distance : l'un la crée, les autres la rejoignent avec un code, et personne n'a à saisir les coordonnées des autres. Les autres laissent l'organisateur les placer. Le capitaine est le référent de l'équipe pendant la soirée. Le rôle est facultatif : si personne ne le prend, l'organisateur le confie à quelqu'un.

---

## 2. Domaine Fonctionnel

- **Domaine** : blackminton
- **Agrégat / Entité clé** : Équipe
- **Statut** : Draft

---

## 3. Définition de la Règle Métier

**Taille.** Une équipe compte de 3 à 6 joueurs inscrits au tournoi (formule « Tournoi » ou « Les deux »). Il n'y a aucun quota de femmes, d'hommes ou d'enfants. Une équipe de moins de 3 joueurs peut exister pendant les inscriptions, mais doit être complète au lancement du tournoi (RF-BLK-005). Un 7ᵉ joueur est refusé.

**Créer une équipe.** Un joueur adulte qui s'inscrit lui-même au tournoi peut créer une équipe. Le nom est tiré au sort (voir « Noms d'équipe »). Il indique si l'équipe est complétable, et reçoit le code d'équipe de 6 caractères à partager. **Le code ne change jamais.**

**Rejoindre une équipe.** Un joueur adulte qui s'inscrit lui-même saisit le code d'équipe. Un adulte ajouté par un autre peut le faire ensuite depuis son propre accès. Un mineur ne rejoint que l'équipe de son inscripteur : c'est l'inscripteur qui l'y place, et le mineur en sort avec lui. Un joueur déjà dans une équipe la quitte avant d'en rejoindre une autre.

**Gérer l'équipe.** Tout adulte de l'équipe peut lui tirer un autre nom et changer son caractère complétable. Un joueur quitte l'équipe lui-même, ou l'inscripteur le retire pour lui : il passe en recherche d'équipe. Personne d'autre ne retire un joueur, sauf l'organisateur.

**Capitaine facultatif.** Un adulte de l'équipe peut se déclarer capitaine, ou abandonner le rôle. L'équipe a au plus un capitaine. Si l'équipe n'en a pas, l'organisateur en désigne un avant le lancement du tournoi, y compris dans les équipes qu'il a formées (RF-BLK-005). Un mineur n'est jamais capitaine. Le capitaine qui quitte l'équipe perd le rôle, sans qu'il soit transmis automatiquement.

**Une équipe sans adulte** est dissoute, et ses joueurs passent en recherche d'équipe.

**Noms d'équipe.** Personne n'écrit le nom d'une équipe : il est tiré au sort, à la création, dans une liste fixe d'une quarantaine de noms festifs (« Les Fous du volant », « Plumes en folie », « Bad Guys »…). Les noms sont affichés en public pendant la soirée : la liste évite les noms déplacés. Deux équipes d'une même soirée ne portent pas le même nom, sans distinction de majuscules ni d'accents : le tirage écarte les noms pris. Tant que les inscriptions sont ouvertes, l'équipe peut tirer un autre nom, différent de l'actuel. L'organisateur fait de même, sans saisie libre. Liste épuisée, un numéro départage (« Les Comètes 2 »).

**Visibilité.** La composition d'une équipe, avec le prénom et l'initiale du nom et la mention du capitaine, n'est visible que par ses membres et par les organisateurs.

**Après la clôture.** Seul un organisateur modifie les équipes.

---

## 4. Scénarios d'Acceptation (Gherkin)

```gherkin
# language: fr

Fonctionnalité: Équipes de la soirée blackminton

  Scénario: Créer une équipe
    Quand Marc s'inscrit au tournoi et crée l'équipe « Les Fluos », complétable
    Alors l'équipe « Les Fluos » existe avec Marc
    Et Marc reçoit un code d'équipe à partager
    Et l'équipe n'a pas de capitaine

  Scénario: Se déclarer capitaine
    Étant donné l'équipe « Les Fluos » sans capitaine
    Quand Sophie, adulte de l'équipe, se déclare capitaine
    Alors Sophie est capitaine des « Fluos »

  Scénario: Un seul capitaine
    Étant donné Sophie capitaine des « Fluos »
    Quand Paul, de la même équipe, se déclare capitaine
    Alors il est refusé avec « Sophie est déjà capitaine »

  Scénario: L'organisateur désigne un capitaine
    Étant donné une équipe sans capitaine au moment de lancer le tournoi
    Quand l'organisateur ouvre le lancement
    Alors l'équipe lui est signalée « sans capitaine »
    Et il désigne l'un de ses adultes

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

  Scénario: Une équipe sans adulte est dissoute
    Étant donné une équipe dont le dernier adulte annule et où ne reste que Jade, mineure
    Alors l'équipe est dissoute
    Et Jade passe en recherche d'équipe

  Scénario: Le nom est tiré au sort, jamais en double
    Étant donné une équipe « Les Comètes » dans la soirée
    Quand Alice crée une équipe
    Alors son équipe reçoit un nom de la liste, autre que « Les Comètes »

  Scénario: Tirer un autre nom
    Étant donné l'équipe d'Alice nommée « Bad Guys », inscriptions ouvertes
    Quand Alice tire un autre nom
    Alors l'équipe change de nom, pour un nom libre de la liste
```
