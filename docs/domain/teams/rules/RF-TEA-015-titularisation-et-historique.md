# RF-TEA-015 : Titularisation et historique incomplet

## 1. Description et Objectif Métier

Un joueur qui a trop joué dans les équipes du dessus ne peut plus redescendre. S'il redescend quand même, ses matchs sont perdus par pénalité, avec en plus la cascade de l'art. 8.3.2 : en J06 de 2026-2027, NBA-7 a perdu sa rencontre 4-0 pour un joueur aligné en SH1 et DH1.

L'outil ne pouvait pas le voir, pour deux raisons :

- il comptait **par équipe** (3 rencontres dans une même équipe) alors que le règlement **cumule** les équipes du dessus ;
- les équipes du dessus ne saisissaient pas leurs compositions, et l'historique vide passait pour un feu vert.

---

## 2. Domaine Fonctionnel

- **Domaine** : teams
- **Agrégat / Entité clé** : `lineup_slots`, `team_fixtures`, `club_teams.number`
- **Statut** : Validé

---

## 3. Définition de la Règle Métier

### Texte de référence

Départementaux mixte et masculin, art. 6.3.2, même texte dans les deux règlements :

> Un joueur ayant disputé plus de 3 rencontres avec une équipe ne pourra plus être aligné dans une équipe inférieure du même club, qui dispute le même championnat.
> Les rencontres se cumulent. Si un joueur joue 3 rencontres pour l'équipe 1 de son club puis descend en équipe 2, dès son premier match en équipe 2 il ne pourra plus jouer pour l'équipe 3.

L'exemple fixe la lecture : 3 rencontres en équipe 1 laissent jouer en équipe 2 (« plus de 3 »), et 3 + 1 ferment l'équipe 3.

### Calcul (`W5`)

Pour l'équipe *N* qu'on compose, on additionne les rencontres du joueur dans les équipes de numéro inférieur à *N*, **du même championnat**, avant la semaine de la journée. Au-delà de 3, l'outil avertit.

- **Une rencontre, pas une ligne** : un SH1 et un DH1 du même soir comptent pour une rencontre.
- **Même championnat** : le mixte ne pèse pas sur le masculin, ni l'inverse. Entre les deux s'appliquent d'autres règles : les renforts croisés (`W6`, art. 6.3.2) et une seule équipe par semaine (`E4`, art. 6.3.7).
- **Vétérans** : leur règlement ne contient aucune règle de titularisation, seulement l'interdiction de jouer pour deux équipes la même journée (art. 6.1.7). Aucun contrôle, et donc pas non plus d'alerte d'historique incomplet.
- **Régional** : art. 4.6.1, au moins 3 rencontres avec une même équipe. L'art. 4.6.2 (« plus de 2 rencontres cumulées dans une ou plusieurs équipes supérieures ») n'est pas encore traduit.

### Régional et départemental (`W9`, `W7`)

Art. 6.1.7, mixte et masculin : « plus de deux rencontres d'ICR ou d'ICN […] ne peut plus participer au ICD ». Une journée de régional comptant deux rencontres, une seule journée complète reste admise. Les vétérans n'ont pas cette règle, ni le plafond d'un joueur venu du régional (`W7`). L'ICN n'est pas suivi.

### Historique incomplet (`W8`)

Pour chaque équipe active du dessus, même championnat, chaque journée régulière passée doit être **connue** : rencontre exempte, forfait, ou rencontre avec une composition. Sinon, l'outil affiche un avertissement qui nomme l'équipe et ses journées manquantes, et renvoie à Badnet.

### Nature

Ces règles restent des **avertissements** : l'historique ne connaît que ce qui est saisi ici. `W5` et `W9` font perdre ses matchs au joueur, d'où leur affichage en rouge dans l'écran du capitaine. `W8` signale un manque de données : c'est une information, pas une faute.

---

## 4. Scénarios d'Acceptation (Gherkin)

```gherkin
# language: fr

Fonctionnalité: Titularisation et historique incomplet

  Scénario: L'exemple du règlement
    Étant donné un joueur qui a disputé 3 rencontres en équipe 1 du masculin
    Et 1 rencontre en équipe 2
    Quand le capitaine de l'équipe 3 l'aligne
    Alors un avertissement de titularisation s'affiche

  Scénario: Trois rencontres ne suffisent pas
    Étant donné un joueur qui a disputé 3 rencontres en équipe 1 du masculin
    Quand le capitaine de l'équipe 2 l'aligne
    Alors aucun avertissement de titularisation ne s'affiche

  Scénario: Les équipes du dessus se cumulent
    Étant donné un joueur qui a disputé 2 rencontres en NBA-5 et 2 en NBA-6, en masculin
    Quand le capitaine de NBA-7 l'aligne
    Alors un avertissement de titularisation s'affiche

  Scénario: Un simple et un double le même soir font une rencontre
    Étant donné un joueur aligné en SH1 et DH1 de NBA-6 sur deux journées
    Quand le capitaine de NBA-7 l'aligne
    Alors aucun avertissement de titularisation ne s'affiche

  Scénario: Le mixte ne compte pas pour le masculin
    Étant donné un joueur qui a disputé 6 rencontres en équipe 2 du mixte
    Quand le capitaine de l'équipe 7 du masculin l'aligne
    Alors aucun avertissement de titularisation ne s'affiche

  Scénario: Les vétérans n'ont pas de titularisation
    Étant donné un joueur qui a disputé 10 rencontres en équipe 1 des vétérans
    Quand le capitaine de l'équipe 2 des vétérans l'aligne
    Alors aucun avertissement de titularisation ne s'affiche

  Scénario: Trop de régional ferme le départemental
    Étant donné un joueur qui a disputé 3 rencontres de régional
    Quand un capitaine du mixte ou du masculin l'aligne
    Alors un avertissement « trop de régional » s'affiche

  Scénario: L'équipe du dessus n'a rien saisi
    Étant donné NBA-6 sans composition sur les journées 2, 3 et 4
    Quand le capitaine de NBA-7 compose la journée 5
    Alors un avertissement indique l'historique incomplet de NBA-6 (J2, J3, J4)
```
