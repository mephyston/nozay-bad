# RF-EVT-004 : Les onglets du calendrier de l'espace adhérent

## 1. Description et Objectif Métier

Le calendrier comptait quatre onglets : « Tout », « Rendez-vous », « Jeu libre », « Interclubs ». « Rendez-vous » n'était que « Tout » sans le jeu libre, et « Tout » noyait les rendez-vous du club sous des séances de jeu libre auxquelles l'adhérent ne va pas. Le jeu libre, lui, doit rester à part : une bonne partie des adhérents ne fait que cela et doit le trouver d'emblée.

---

## 2. Domaine Fonctionnel

- **Domaine** : events (affichage), composé dans `apps/storefront/src/pages/agenda.astro` avec schedules et teams
- **Agrégat / Entité clé** : aucun ; le dernier onglet ouvert est retenu par un cookie de l'appareil (`nba-agenda-vue`)
- **Statut** : Validé

---

## 3. Définition de la Règle Métier

**Trois onglets.**
- **Club** : ce qui concerne l'adhérent — les rendez-vous du club, ses rencontres d'interclubs, sa prochaine séance d'indiv, et les séances de jeu libre où il est inscrit ou qu'il ouvre.
- **Jeu libre** : toutes les séances des quinze prochains jours, pour s'inscrire.
- **Interclubs** : les rencontres de toutes les équipes (RF-TEA-012).

Un onglet n'existe que si le club tient la rubrique (jeu libre, interclubs).

**L'onglet ouvert.** Celui de l'adresse ; à défaut, le dernier ouvert sur cet appareil. Sans l'un ni l'autre : « Jeu libre » pour un adhérent qui n'a ni équipe ni séance d'indiv, « Club » pour les autres. Les anciennes adresses `?vue=tout` et `?vue=rendez-vous` ouvrent « Club ».

---

## 4. Scénarios d'Acceptation (Gherkin)

```gherkin
# language: fr

Fonctionnalité: Les onglets du calendrier

  Scénario: L'adhérent qui ne fait que du jeu libre
    Étant donné un adhérent sans équipe ni séance d'indiv, qui n'a jamais ouvert le calendrier
    Quand il ouvre le calendrier
    Alors l'onglet « Jeu libre » est ouvert

  Scénario: Le dernier onglet est retenu
    Étant donné un adhérent qui a ouvert l'onglet « Interclubs »
    Quand il revient au calendrier depuis la barre de navigation
    Alors l'onglet « Interclubs » est ouvert

  Scénario: L'onglet Club ne montre que ses séances
    Étant donné trois séances de jeu libre cette semaine, dont une où l'adhérent est inscrit
    Quand il ouvre l'onglet « Club »
    Alors seule la séance où il est inscrit y figure, parmi les rendez-vous et ses rencontres
```
