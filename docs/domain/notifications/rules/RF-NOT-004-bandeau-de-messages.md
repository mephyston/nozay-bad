# RF-NOT-004 : Le bandeau de messages de l'espace adhérent

## 1. Description et Objectif Métier

Beaucoup d'adhérents n'activent pas les notifications, et ceux qui les ont activées les laissent parfois passer. Une date de rencontre à saisir, une sélection, une commande à régler restent alors ignorées. L'espace adhérent les montre donc lui-même, dans une bulle de couleur vive qui monte du bas de l'écran, à la manière des sites d'information sportive.

---

## 2. Domaine Fonctionnel

- **Domaine** : notifications (affichage), composé dans `apps/storefront` (`lib/banner-messages.ts`, `pages/api/bandeau.ts`, `components/MessageBanner.svelte`) à partir des lectures de teams, members, shop
- **Agrégat / Entité clé** : aucun stockage ; les messages se calculent à la lecture
- **Statut** : Validé

---

## 3. Définition de la Règle Métier

**Pour qui.** Tout adhérent connecté, notifications activées ou non. Les messages concernent le **profil actif**.

**Un message à la fois.** La bulle montre le plus urgent, et combien d'autres attendent. On la ferme d'une croix ; le suivant prend la place. Un message peut porter une action (« Saisir », « Composer », « Voir ») qui mène à l'écran où le traiter.

**L'ordre.**
1. **Capitaine et vice-capitaine** : une rencontre sans date saisie dont la semaine commence dans les sept jours (« date à saisir », cf. RF-TEA-014) ; sinon, une rencontre datée dans les deux jours dont la composition n'est pas validée.
2. **Joueur** : il est aligné sur une composition publiée, pour une rencontre dans les sept jours.
3. **Paiement** : le restant dû de la cotisation ; les commandes de la boutique en attente de paiement.
4. **Club** : les anniversaires du jour, avec l'âge atteint et un gâteau — c'est le seul endroit de l'espace adhérent où ils paraissent, l'accueil n'a plus d'encart ; les rencontres des équipes du club datées du jour.

Chaque rubrique ne paraît que si le club tient la fonctionnalité correspondante (interclubs, boutique, anniversaires).

**Fermé, il ne revient pas** sur cet appareil — tant qu'il dit la même chose. Une autre date, un autre montant, une autre composition en font un nouveau message, qui revient. Suivre l'action ne ferme pas le message : s'il reste à faire, il reviendra.

**La cloche.** Dans l'en-tête, une cloche garde tous les messages du jour, fermés compris : fermer la bulle ne fait pas perdre l'information. Un point rouge signale des messages ni ouverts dans la cloche ni fermés dans la bulle ; ouvrir la cloche les marque lus.

**Fraîcheur.** Les messages sont relus au plus tous les quarts d'heure par session, et aussitôt après avoir suivi une action.

---

## 4. Scénarios d'Acceptation (Gherkin)

```gherkin
# language: fr

Fonctionnalité: Le bandeau de messages

  Scénario: Le capitaine doit dater sa rencontre
    Étant donné un capitaine dont la rencontre de la semaine prochaine n'a pas de date
    Quand il ouvre l'espace adhérent
    Alors la bulle annonce « date de la rencontre à saisir » avec un bouton « Saisir »

  Scénario: L'ordre de l'urgence
    Étant donné un capitaine qui doit dater une rencontre, une cotisation à régler et un anniversaire du jour
    Quand il ouvre l'espace adhérent
    Alors la bulle montre d'abord la date à saisir, et annonce 2 autres messages

  Scénario: Fermer un message
    Étant donné la bulle « Votre cotisation : il reste 45,50 € à régler. »
    Quand l'adhérent la ferme
    Alors le message suivant paraît
    Et la cotisation ne revient pas sur cet appareil tant que le montant reste le même

  Scénario: Relire un message fermé
    Étant donné l'adhérent qui a fermé la bulle « Joyeux anniversaire à Léa Martin (12 ans) ! »
    Quand il ouvre la cloche de l'en-tête
    Alors il y retrouve le message, avec un gâteau
    Et le point rouge disparaît

  Scénario: Le joueur aligné
    Étant donné une composition publiée qui aligne l'adhérent en SH2 mercredi
    Quand il ouvre l'espace adhérent
    Alors la bulle annonce « Vous êtes aligné en SH2 … mercredi 9 décembre à 20 h »

  Scénario: Rien à dire
    Étant donné un adhérent sans rencontre, sans dette et sans anniversaire au club
    Quand il ouvre l'espace adhérent
    Alors aucune bulle ne paraît
```
