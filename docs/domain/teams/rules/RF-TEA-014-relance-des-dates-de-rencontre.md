# RF-TEA-014 : Relance des dates de rencontre au staff de l'équipe

## 1. Description et Objectif Métier

En départemental, chaque rencontre a son propre jour, convenu entre les clubs : le comité ne fixe que la semaine. Tant que le capitaine n'a pas saisi la date, les adhérents ne voient qu'une bande « date à confirmer » dans le calendrier, l'agenda personnel n'a rien à inscrire et l'annonce du matin ne part pas. Le capitaine qui oublie ne le sait pas.

---

## 2. Domaine Fonctionnel

- **Domaine** : teams (`remind-fixture-dates`), déclenché par `apps/api/src/scheduled.ts`
- **Agrégat / Entité clé** : `team_fixtures.played_at`, `championship_days.week_start`, `championship_days.match_date`
- **Statut** : Validé

---

## 3. Définition de la Règle Métier

**Qui.** Le capitaine et le vice-capitaine de l'équipe, sur leur adresse personnelle (jamais celle des parents). Un championnat aux effectifs non publiés n'a pas de staff aux yeux des adhérents : rien ne part.

**Quand.** Avec l'envoi du matin, quand la semaine de la journée commence dans les **sept jours** qui suivent. **Une seule fois par rencontre** : la relance n'est pas répétée les matins suivants.

**Ce qui déclenche.** Une rencontre sans date saisie par le capitaine. Le jour commun fixé par le comité (vétérans) ne suffit pas : l'heure et le lieu manquent, et le message le dit. Un rang exempt ou forfait ne compte pas ; une journée à deux rencontres ne donne qu'une relance.

**Où.** Notification de la catégorie « Mes équipes interclubs », « NBA-2 — J4 : date à saisir », qui mène à la journée de l'équipe, là où la date se saisit.

**Réglage du club.** « Relance des dates de rencontre », dans les envois programmés ; il suppose les notifications et les interclubs. Allumé par défaut.

---

## 4. Scénarios d'Acceptation (Gherkin)

```gherkin
# language: fr

Fonctionnalité: Relancer le staff d'une rencontre sans date

  Scénario: Une semaine avant, une seule fois
    Étant donné une rencontre du mixte la semaine du lundi 30 novembre, sans date
    Quand passe l'envoi du matin le jeudi 26 novembre
    Alors le capitaine et le vice-capitaine reçoivent « date à saisir »
    Et le lendemain, rien ne repart

  Scénario: La rencontre est datée
    Étant donné que le capitaine a saisi le mardi 1er décembre à 20 h 30
    Quand passe l'envoi du matin
    Alors aucune relance ne part

  Scénario: Le jour du comité ne suffit pas
    Étant donné une journée fixée par le comité au dimanche 6 décembre
    Et un capitaine qui n'a saisi ni heure ni lieu
    Quand passe l'envoi du matin
    Alors la relance réclame l'heure et le lieu de la rencontre du dimanche 6 décembre

  Scénario: Équipe exempte ou championnat non publié
    Étant donné une équipe exempte sur la journée, ou un championnat dont les effectifs ne sont pas publiés
    Quand passe l'envoi du matin
    Alors aucune relance ne part
```

---

## 5. Notes d'Implémentation

- Le dédoublonnage passe par `skipIfSentSince` (huit jours) sur la source `teams:fixture-date-reminder:<équipe>:J<n>`.
- Absente de `club_features`, la clé `reminder_fixture_dates` est allumée : aucune migration.
