# RF-NOT-004 : Le bandeau de messages de l'espace adhérent

## 1. Description et Objectif Métier

Beaucoup d'adhérents n'activent pas les notifications, et ceux qui les ont activées les laissent parfois passer. Une date de rencontre à saisir, une sélection, une commande à régler restent alors ignorées. L'espace adhérent les montre donc lui-même, dans une bannière de couleur vive qui monte du bas de l'écran, à la manière des bannières d'alerte des sites d'information sportive.

---

## 2. Domaine Fonctionnel

- **Domaine** : notifications (affichage), composé dans `apps/storefront` (`lib/banner-messages.ts`, `pages/api/bandeau.ts`, `components/MessageBanner.svelte`) à partir des lectures de teams, members, shop
- **Agrégat / Entité clé** : aucun stockage ; les messages se calculent à la lecture
- **Statut** : Validé

---

## 3. Définition de la Règle Métier

**Pour qui.** Tout adhérent connecté, notifications activées ou non. Les messages concernent le **profil actif**.

**La bannière.** Pleine largeur, collée au bas de l'écran, angles du haut arrondis au téléphone, droits à l'ordinateur ; au téléphone, la barre d'onglets flotte par-dessus et le contenu se tient au-dessus d'elle. Elle monte depuis le bas. Une icône, un **titre en gras**, le détail sans graisse, un bouton d'action, une croix — sur une seule ligne : le texte passe à la ligne plutôt que le bouton.

**Un message à la fois.** La bannière montre le plus urgent, et combien d'autres attendent dans la cloche. On la ferme d'une croix ; le suivant monte à son tour. Quand plusieurs messages attendent, deux flèches passent de l'un à l'autre. Tant qu'elle n'est pas fermée, elle suit l'adhérent de page en page : déjà en place sur la page suivante, elle ne réapparaît pas. L'action (« Saisir », « Composer », « Voir ») mène à l'écran où traiter le message.

**Anniversaire.** Le message d'anniversaire fait exploser des confettis sur tout l'écran, une fois par jour et par appareil ; son bouton « Fêter » les relance. Rien ne s'anime pour qui a demandé à son système de réduire les animations.

**L'ordre.**
1. **Capitaine et vice-capitaine** : une rencontre sans date saisie dont la semaine commence dans les sept jours (« date à saisir », cf. RF-TEA-014) ; sinon, une rencontre datée dans les deux jours dont la composition n'est pas validée.
2. **Joueur** : il est aligné sur une composition publiée, pour une rencontre dans les sept jours.
   **Bénévoles du tournoi** : un tournoi du club, inscriptions ouvertes, auquel l'adhérent n'est pas inscrit — « Le tournoi a besoin de vous » (buvette, installation et rangement des terrains…). Dans la bannière, deux appels : de J-14 à J-8, puis de J-7 à la veille ; fermer le premier n'éteint pas le second. Dans la cloche, l'appel reste de J-14 au jour du tournoi inclus, et **son point rouge ne s'éteint pas à l'ouverture** : seuls l'inscription ou le tournoi passé le font disparaître. « Je m'inscris » l'inscrit sur place au rendez-vous déjà au calendrier, sans quitter la page ; la bannière remercie puis le message disparaît, de la bannière comme de la cloche.
3. **Paiement** : le restant dû de la cotisation ; les commandes de la boutique en attente de paiement.
4. **Club** : les anniversaires du jour, avec l'âge atteint et un gâteau — c'est le seul endroit de l'espace adhérent où ils paraissent, l'accueil n'a plus d'encart ; les rencontres des équipes du club datées du jour.

Chaque rubrique ne paraît que si le club tient la fonctionnalité correspondante (interclubs, boutique, anniversaires).

**Fermé, il ne revient pas** sur cet appareil — tant qu'il dit la même chose. Une autre date, un autre montant, une autre composition en font un nouveau message, qui revient. Suivre l'action ne ferme pas le message et ne le marque pas lu : s'il reste à faire, il reste dans la bannière, et disparaît de lui-même une fois traité.

**La cloche.** Dans l'en-tête, une cloche garde tous les messages du jour, fermés compris. Ouverte, elle reprend la bannière à l'envers : un panneau pleine largeur, aux couleurs de la recherche, qui descend du haut de l'écran, chaque message avec son icône, son titre, son détail et son bouton, sur un voile sombre qui referme au toucher : fermer la bannière ne fait pas perdre l'information. Un point rouge signale des messages ni ouverts dans la cloche ni fermés dans la bannière ; ouvrir la cloche les marque lus.

**Fraîcheur.** Les messages sont relus au plus tous les quarts d'heure par session, et aussitôt après toute écriture faite depuis l'espace adhérent (inscription ou désinscription, date saisie, commande…) : se désinscrire du tournoi fait revenir l'appel dès la page suivante.

---

## 4. Scénarios d'Acceptation (Gherkin)

```gherkin
# language: fr

Fonctionnalité: Le bandeau de messages

  Scénario: Le capitaine doit dater sa rencontre
    Étant donné un capitaine dont la rencontre de la semaine prochaine n'a pas de date
    Quand il ouvre l'espace adhérent
    Alors la bannière titre « Date de rencontre à saisir » avec un bouton « Saisir »

  Scénario: L'ordre de l'urgence
    Étant donné un capitaine qui doit dater une rencontre, une cotisation à régler et un anniversaire du jour
    Quand il ouvre l'espace adhérent
    Alors la bannière montre d'abord la date à saisir, et annonce 2 autres messages dans la cloche

  Scénario: Fermer un message
    Étant donné la bannière « Cotisation à régler » : « Il reste 45,50 € à régler sur votre cotisation. »
    Quand l'adhérent la ferme
    Alors le message suivant paraît
    Et la cotisation ne revient pas sur cet appareil tant que le montant reste le même

  Scénario: Relire un message fermé
    Étant donné l'adhérent qui a fermé la bannière « Joyeux anniversaire ! » : « Léa Martin fête ses 12 ans aujourd'hui. »
    Quand il ouvre la cloche de l'en-tête
    Alors il y retrouve le message, avec un gâteau
    Et le point rouge disparaît

  Scénario: Les confettis d'un anniversaire
    Étant donné l'anniversaire de Léa Martin aujourd'hui
    Quand un adhérent voit monter la bannière pour la première fois de la journée
    Alors des confettis explosent sur tout l'écran
    Et ils ne repartent pas aux pages suivantes, sauf sur « Fêter »

  Scénario: Le tournoi cherche des bénévoles
    Étant donné le tournoi du club dans neuf jours, inscriptions ouvertes
    Et un adhérent qui n'y est pas inscrit
    Quand il ouvre l'espace adhérent
    Alors la bannière titre « Le tournoi a besoin de vous » avec « Je m'inscris »
    Quand il appuie sur « Je m'inscris »
    Alors il est inscrit au tournoi, la bannière le remercie, puis le message disparaît

  Scénario: Le tournoi insiste dans la cloche
    Étant donné le tournoi du club dans cinq jours et un adhérent qui n'y est pas inscrit
    Quand il ouvre la cloche puis la referme
    Alors le point rouge reste allumé
    Et il s'éteint quand l'adhérent s'inscrit, ou le lendemain du tournoi

  Scénario: Le joueur aligné
    Étant donné une composition publiée qui aligne l'adhérent en SH2 mercredi
    Quand il ouvre l'espace adhérent
    Alors la bannière titre « Vous êtes aligné » : « En SH2 avec … mercredi 9 décembre à 20 h »

  Scénario: Rien à dire
    Étant donné un adhérent sans rencontre, sans dette et sans anniversaire au club
    Quand il ouvre l'espace adhérent
    Alors aucune bannière ne paraît
```
