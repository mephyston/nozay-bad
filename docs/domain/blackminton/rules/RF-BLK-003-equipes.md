# RF-BLK-003 : Les équipes

## 1. Description et Objectif Métier

Le tournoi se joue par équipes de 3 à 6 joueurs. Les joueurs n'ont pas à s'en occuper : ils déclarent qui vient et avec qui ils jouent (le groupe, RF-BLK-002), et l'organisateur forme les équipes le soir même (RF-BLK-005). Le capitaine est le référent de l'équipe pendant la soirée ; l'outil le désigne, l'organisateur peut le changer.

---

## 2. Domaine Fonctionnel

- **Domaine** : blackminton
- **Agrégat / Entité clé** : Équipe
- **Statut** : Draft

---

## 3. Définition de la Règle Métier

**Taille.** Une équipe compte de 3 à 6 joueurs inscrits au tournoi (formule « Tournoi » ou « Les deux »). Il n'y a aucun quota de femmes, d'hommes ou d'enfants. Un 7ᵉ joueur est refusé.

**Naissance.** Une équipe naît dans l'admin, à la formation (RF-BLK-005) ou quand l'organisateur y place des joueurs. Le portail n'en crée pas. Elle reçoit un code de 6 caractères, interne, que les joueurs ne voient jamais.

**Complétable.** Une équipe formée d'un groupe qui veut jouer seul ne l'est pas ; les autres le sont. L'organisateur peut changer ce caractère.

**Capitaine.** L'équipe a au plus un capitaine, toujours un adulte de l'équipe ; un mineur ne l'est jamais. L'outil le désigne d'office, à la formation pour les équipes qu'elle touche, puis au lancement du tournoi pour toute équipe engagée qui n'en a pas : l'adulte qui a inscrit le groupe le plus nombreux de l'équipe, à défaut le premier adulte, un présent passant avant un absent. L'organisateur peut le changer à tout moment ; l'outil ne remplace jamais un capitaine déjà désigné. Le capitaine qui quitte l'équipe perd le rôle, et l'équipe en recevra un autre au lancement.

**Une équipe sans adulte** est dissoute, et ses joueurs passent en recherche d'équipe.

**Noms d'équipe.** Personne n'écrit le nom d'une équipe : il est tiré au sort, à la création, dans une liste fixe d'une quarantaine de noms festifs (« Les Fous du volant », « Plumes en folie », « Bad Guys »…). Les noms sont affichés en public pendant la soirée : la liste évite les noms déplacés. Deux équipes d'une même soirée ne portent pas le même nom, sans distinction de majuscules ni d'accents : le tirage écarte les noms pris. L'organisateur peut tirer un autre nom, sans saisie libre. Liste épuisée, un numéro départage (« Les Comètes 2 »).

**Visibilité.** Dès qu'un joueur est placé, le portail lui montre le nom de son équipe et ses coéquipiers, prénom et initiale du nom, capitaine signalé. Les autres équipes ne sont visibles que par leur nom, sur le suivi du tournoi.

---

## 4. Scénarios d'Acceptation (Gherkin)

```gherkin
# language: fr

Fonctionnalité: Équipes de la soirée blackminton

  Scénario: Le portail ne parle pas d'équipe avant la formation
    Étant donné Marc, inscrit au tournoi avec Sophie
    Quand il ouvre son inscription
    Alors il lit qu'il jouera avec Sophie, et qu'il verra le nom de l'équipe après la formation

  Scénario: Le joueur voit son équipe une fois formée
    Étant donné l'organisateur qui a placé Marc et Sophie dans « Les Fluos » avec Paul
    Quand Marc ouvre son inscription
    Alors il voit « Les Fluos », avec Sophie et Paul

  Scénario: Le capitaine est désigné d'office
    Étant donné Léa, qui a inscrit Tom et sa fille Jade, placés par la formation dans « Les Fluos » avec Paul
    Quand la formation est appliquée
    Alors Léa est capitaine des « Fluos »

  Scénario: Une équipe sans capitaine en reçoit un au lancement
    Étant donné « Les Comètes », formées à la main, sans capitaine, dont Alice est présente et Bruno absent
    Quand l'organisateur lance le tournoi
    Alors Alice est capitaine des « Comètes »

  Scénario: L'outil ne remplace pas le choix de l'organisateur
    Étant donné « Les Fluos », dont l'organisateur a fait Paul capitaine
    Quand le tournoi est lancé
    Alors Paul reste capitaine

  Scénario: Équipe pleine
    Étant donné l'équipe « Les Fluos » avec 6 joueurs
    Quand l'organisateur y place un joueur de plus
    Alors il est refusé avec « L'équipe est complète »

  Scénario: Une équipe sans adulte est dissoute
    Étant donné une équipe dont le dernier adulte annule et où ne reste que Jade, mineure
    Alors l'équipe est dissoute
    Et Jade passe en recherche d'équipe

  Scénario: Le nom est tiré au sort, jamais en double
    Étant donné une équipe « Les Comètes » dans la soirée
    Quand l'organisateur forme une équipe
    Alors elle reçoit un nom de la liste, autre que « Les Comètes »
```
