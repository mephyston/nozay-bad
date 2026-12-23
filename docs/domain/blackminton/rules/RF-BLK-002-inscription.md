# RF-BLK-002 : Inscription et identification

## 1. Description et Objectif Métier

La soirée accueille des adhérents et des externes. Personne ne doit avoir à créer un compte. Un joueur peut inscrire ses coéquipiers ou ses enfants d'un coup, et chacun garde ensuite la main sur sa propre inscription.

---

## 2. Domaine Fonctionnel

- **Domaine** : blackminton
- **Agrégat / Entité clé** : Joueur
- **Statut** : Draft

---

## 3. Définition de la Règle Métier

**Identification par code.** Le joueur saisit son courriel et reçoit un code à 6 chiffres, sur le modèle de la buvette. Le code vérifié ouvre une session sur ce navigateur pour la soirée. Les courriels partent par Brevo. Le courriel de confirmation contient en plus un lien qui ramène à l'inscription.

**Entrée des adhérents par leur espace.** Un adhérent connecté à l'espace adhérent entre sur le portail sans code, comme par une connexion unique : l'espace adhérent atteste l'adresse de sa session.
- *Depuis le portail*, sans session : la page de connexion fait d'abord, une fois par heure au plus, un aller-retour invisible par l'espace adhérent. Connecté là-bas, l'adhérent revient connecté ; sinon il trouve la demande de code. La page offre aussi le bouton « Se connecter avec » suivi du sigle du club, qui passe par la connexion de l'espace adhérent si besoin.
- *Depuis l'espace adhérent* : le bouton « S'inscrire à la soirée » de l'agenda ouvre le portail, qui demande de confirmer l'adresse d'un geste (« C'est bien moi »). C'est l'entrée de l'iPhone, dont l'application installée ne partage pas ses cookies avec Safari. Sur iPhone et iPad, la page de connexion du portail le rappelle sous son bouton.
- *Garde-fous* : l'espace adhérent obtient de l'API un passe à usage unique, valable deux minutes, dont l'API ne garde que l'empreinte. Il ne renvoie qu'au portail, à l'adresse fixée au build. Le portail n'accepte un passe venu de son propre aller-retour qu'accompagné du jeton d'état qu'il a posé dans le navigateur ; tout autre passe passe par la confirmation. Un lien de passe forgé ne connecte donc personne à son insu sous l'adresse d'un autre.

**Inscription de soi.** Le joueur renseigne :
- son prénom, son nom et son courriel (déjà vérifié) ;
- sa formule ;
- son niveau, obligatoire si la formule comprend le tournoi et jamais demandé pour le jeu libre seul ;
- l'acceptation des conditions d'inscription et de la politique de confidentialité, obligatoire.

**Inscription d'autres joueurs.** Un joueur qui s'inscrit peut ajouter, dans la même démarche, d'autres joueurs dont il devient l'inscripteur :

| | Adulte ajouté | Mineur ajouté |
|---|---|---|
| Courriel | Obligatoire | Aucun |
| Prénom, nom, formule, niveau | Saisis par l'inscripteur | Saisis par l'inscripteur, qui consent pour lui |
| Au tournoi | Joue avec le groupe de l'inscripteur | Joue avec le groupe de l'inscripteur |
| Peut être capitaine | Oui | Non |
| Prévenu | Par courriel : « X t'a inscrit », avec sa formule et le lien du portail | Non |
| Gère son inscription | Oui, en se connectant avec son propre courriel, sans confirmation préalable | Non, c'est l'inscripteur qui la gère |

**Le groupe.** L'inscripteur et tous ceux qu'il inscrit, puis ceux qu'un adulte ajouté inscrit à son tour, forment un groupe : au tournoi, ils jouent dans la même équipe. Pour jouer avec des amis, on les inscrit soi-même, avec leur courriel ; chacun reçoit un courriel et gère ensuite son inscription. Le portail ne parle pas d'équipe : ni nom, ni code, ni création. Les équipes naissent à la formation, par l'organisateur (RF-BLK-005).

**Vœu du groupe.** Dès que le groupe compte 3 joueurs du tournoi, celui qui l'a ouvert indique, à l'inscription puis jusqu'à la clôture, si le groupe joue **rien que lui** ou s'il **accepte d'être complété** (par défaut). En deçà de 3, il n'y a rien à choisir : l'équipe sera complétée. Le nom de l'équipe et les coéquipiers apparaissent sur le portail dès que l'organisateur a formé les équipes.

**Seuls des joueurs.** En v1, l'inscripteur joue toujours. Un mineur n'est jamais inscrit seul.

**Un courriel, un joueur par soirée.** Un courriel déjà inscrit à la soirée est refusé avec « Cette adresse est déjà inscrite », sans dire par qui. Le propriétaire de l'adresse reçoit de toute façon un courriel à chaque inscription validée sous son adresse. Un doublon de mineur (même prénom, même nom, même inscripteur) est signalé à l'organisateur, qui tranche.

**Modifications jusqu'à la clôture.** Jusqu'à la clôture des inscriptions, le joueur, ou l'inscripteur pour un mineur, peut changer de formule, de niveau ou annuler. Un adulte ajouté peut le faire lui-même, comme son inscripteur. Si un adulte ajouté annule, l'inscripteur le voit sur le portail, sans courriel. Passer à « Jeu libre » retire le joueur de son équipe.

**Annulation et inscripteur.** Un inscripteur ne peut pas annuler sa propre inscription tant qu'il reste un mineur qu'il a inscrit : il annule d'abord celle du mineur. S'il annule la sienne, les adultes qu'il avait inscrits restent inscrits et deviennent autonomes. Une démarche inscrit au plus dix joueurs en plus de l'inscripteur ; un inscrit peut revenir en ajouter d'autres.

**Après la clôture.** Seul un organisateur modifie, y compris juste avant la soirée pour retirer un absent. Le jour même, il inscrit les arrivants sur place jusqu'à la limite sur place, avec les mêmes informations, l'acceptation se faisant oralement.

**Ce que fait l'organisateur.** Depuis l'admin, jusqu'à la clôture de la soirée, il corrige le nom, la formule ou le niveau d'un inscrit, inscrit un arrivant et retire un inscrit. La caisse de l'accueil inscrit aussi un arrivant, seul ou dans le groupe ouvert, sans rien pouvoir corriger ni retirer. Un arrivant adulte donne son courriel ; un mineur arrive avec un adulte déjà inscrit, dans son groupe. Jusqu'à la limite sur place, un arrivant au tournoi est en recherche d'équipe ; après, il rejoint une équipe qui a de la place, ou s'inscrit au jeu libre.

**Un joueur payé reste inscrit.** Un joueur qui a un paiement en vigueur n'annule pas lui-même son inscription (« Cette inscription est déjà payée : adressez-vous à l'organisateur »). Le portail affiche alors l'adresse de contact du club, réglée dans l'admin. L'organisateur annule d'abord le paiement, puis retire le joueur ; les paiements annulés partent avec l'inscription, la comptabilité n'ayant reçu que la synthèse de la clôture.

**Pas de paiement en ligne.** L'inscription annonce le montant à payer sur place.

---

## 4. Scénarios d'Acceptation (Gherkin)


**Tournoi lancé.** Dès que le tournoi est lancé, le portail refuse toute inscription ou tout changement de formule qui comprend le tournoi : « Le tournoi a commencé : inscrivez-vous sur place. » Le jeu libre seul reste ouvert jusqu'à la fermeture des inscriptions.

```gherkin
# language: fr

Fonctionnalité: Inscription à la soirée blackminton

  Scénario: Un externe s'inscrit au tournoi
    Étant donné une soirée dont les inscriptions sont ouvertes
    Et Léa, qui n'est pas adhérente, a vérifié son courriel avec le code reçu
    Quand elle s'inscrit seule à « Tournoi », niveau « intermédiaire »
    Et accepte les conditions d'inscription
    Alors son inscription est enregistrée
    Et elle reçoit un courriel de confirmation annonçant 5 € à payer sur place

  Scénario: Le niveau n'est pas demandé pour le jeu libre seul
    Quand un joueur choisit la formule « Jeu libre »
    Alors le formulaire ne demande pas de niveau

  Scénario: Le niveau est obligatoire pour le tournoi
    Quand un joueur s'inscrit à « Les deux » sans niveau
    Alors l'inscription est refusée avec « Indiquez votre niveau »

  Scénario: Un parent inscrit son enfant, qui jouera avec lui
    Quand Marc s'inscrit au tournoi et ajoute sa fille Jade, mineure, formule « Tournoi »
    Alors Jade est dans le groupe de Marc, qui jouera dans la même équipe
    Et aucun courriel n'est envoyé pour Jade

  Scénario: Un groupe de trois choisit de jouer seul
    Quand Léa s'inscrit au tournoi avec Tom et Zoé, et choisit « Rien que nous »
    Alors leur groupe formera une équipe à lui seul, que l'organisateur ne complète pas

  Scénario: Un groupe de deux n'a rien à choisir
    Quand Léa s'inscrit au tournoi avec Tom
    Alors le formulaire annonce que l'équipe sera complétée par les organisateurs

  Scénario: Un adulte ajouté est prévenu et garde la main
    Étant donné Marc qui inscrit Paul avec le courriel paul@exemple.fr
    Quand l'inscription est validée
    Alors Paul reçoit « Marc t'a inscrit à la soirée blackminton »
    Et Paul peut se connecter avec son courriel et annuler son inscription

  Scénario: Un courriel déjà inscrit est refusé
    Étant donné paul@exemple.fr déjà inscrit à la soirée
    Quand quelqu'un inscrit un joueur avec paul@exemple.fr
    Alors l'inscription est refusée avec « Cette adresse est déjà inscrite »
    Et le message ne nomme pas l'inscripteur

  Scénario: Plus de modification par le joueur après la clôture
    Étant donné une soirée dont les inscriptions sont closes
    Quand un joueur tente de changer de formule depuis le portail
    Alors la modification est refusée avec « Les inscriptions sont closes, adressez-vous à l'organisateur »

  Scénario: Inscription sur place
    Étant donné le jour de la soirée, à 19h30
    Quand un organisateur inscrit un arrivant à « Tournoi », niveau « débutant »
    Alors le joueur est inscrit en recherche d'équipe

  Scénario: Retirer un absent payé
    Étant donné Léa payée 8 € en espèces, absente
    Quand l'organisateur la retire
    Alors le retrait est refusé tant que son paiement n'est pas annulé

  Scénario: Trop tard pour s'inscrire sur place
    Étant donné le jour de la soirée, à 20h05, après la limite sur place
    Quand un organisateur inscrit un arrivant au tournoi
    Alors l'admin prévient que les équipes sont déjà formées et propose le jeu libre ou l'ajout à une équipe existante

  Scénario: Un inscripteur ne part pas sans le mineur qu'il a inscrit
    Étant donné Alice, inscrite, qui a inscrit son fils Léo
    Quand Alice annule sa propre inscription
    Alors l'annulation est refusée : elle doit d'abord annuler celle de Léo

  Scénario: Les adultes ajoutés restent inscrits quand leur inscripteur annule
    Étant donné Alice, qui a inscrit Bruno
    Quand Alice annule sa propre inscription
    Alors Bruno reste inscrit et gère seul son inscription

  Scénario: Un adhérent connecté entre sans code
    Étant donné Marc, connecté à l'espace adhérent dans ce navigateur
    Quand il ouvre l'inscription du portail
    Alors il y est connecté sous son adresse, sans avoir saisi de code

  Scénario: Un visiteur sans espace adhérent reçoit un code
    Étant donné Léa, qui n'est pas adhérente
    Quand elle ouvre l'inscription du portail
    Alors la page de connexion lui demande son adresse pour recevoir un code

  Scénario: Depuis l'application, l'adhérent confirme son adresse
    Étant donné Marc, dans l'application de l'espace adhérent
    Quand il touche « S'inscrire à la soirée »
    Alors le portail lui demande de confirmer l'adresse de Marc avant de le connecter

  Scénario: Un passe ne sert qu'une fois
    Étant donné un passe déjà échangé par le portail
    Quand il est présenté de nouveau
    Alors il est refusé et le portail demande un code
```
