# RF-BLK-001 : La soirée et ses réglages

## 1. Description et Objectif Métier

La soirée blackminton revient chaque année, avec ses dates, ses tarifs et son règlement. Elle doit apparaître dans l'agenda de l'admin et sur le site comme tout autre rendez-vous, sans qu'on saisisse son titre et sa date une deuxième fois. C'est la catégorie de l'agenda qui fait d'un rendez-vous une soirée blackminton.

---

## 2. Domaine Fonctionnel

- **Domaine** : blackminton (rendez-vous porté par `events`, composé par `apps/api`)
- **Agrégat / Entité clé** : Soirée
- **Statut** : Draft

---

## 3. Définition de la Règle Métier

**Une catégorie d'agenda dédiée.** L'agenda gagne la catégorie « Soirée blackminton », affichée « Blackminton » sur le site. Créer un rendez-vous de cette catégorie crée la soirée correspondante. Le titre, la date, le lieu, la description et la publication restent gérés par l'agenda.

**Un seul parcours d'inscription.** L'inscription de l'agenda, réservée aux adhérents (RF-EVT-001), est forcée à « aucune » pour ce rendez-vous. Son lien externe pointe vers le portail. La description et l'actualité qui l'annonce tiennent lieu de page d'information sur le site.

**Réglages de la soirée.** Chaque soirée porte ses propres réglages, modifiables par un organisateur :

| Réglage | Valeur par défaut |
|---|---|
| Prix du jeu libre, du tournoi, des deux | 5 €, 5 €, 8 € |
| Horaires du jeu libre | 17h30 à 20h |
| Horaires du tournoi | 20h à 22h30 |
| Début des finales | Vide : fin du tournoi moins 20 min (RF-BLK-006) |
| Ouverture des inscriptions en ligne | Fermée tant qu'elle n'est pas ouverte |
| Clôture des inscriptions en ligne | La veille de la soirée à 23h59 |
| Limite des inscriptions sur place et formation des équipes | 19h45 le jour même |
| Nombre de terrains | 7 |
| Durée d'un match (rotation) | 12 min |
| Catégorie comptable | « Blackminton », configurable |
| Moyens de paiement de la clôture (espèces, SumUp) | Ceux de la buvette ; à défaut, le premier moyen « espèces » et le premier « carte » actifs |
| Conditions d'inscription et règlement du tournoi | Texte modifiable, prérempli |
| Adresse de l'organisateur | Vide : l'adresse de contact du club. Un joueur déjà payé y écrit pour annuler son inscription |

**Un prix figé au paiement.** Un changement de prix n'affecte pas les paiements déjà enregistrés.

**Le portail montre la prochaine soirée.** Le portail affiche la prochaine soirée publiée dont la date n'est pas passée. S'il n'y en a pas, il affiche « Prochaine soirée bientôt annoncée ». L'accueil s'ouvre sur l'affiche de la soirée : titre, date, horaires, lieu du rendez-vous de l'agenda, tarif de départ et bouton d'inscription visible sans défiler. Le nombre d'inscrits n'y paraît qu'à partir de 20 : en deçà il découragerait plus qu'il n'entraîne. Le lien vers le tournoi en direct n'apparaît que le jour de la soirée. Une soirée dont le rendez-vous est annulé ou repassé en brouillon n'accepte plus d'inscriptions, et ses inscrits restent visibles dans l'admin.

**Fonctionnalité du club, livrée éteinte.** La fonctionnalité « Soirée blackminton » (prérequis : l'agenda) arrive éteinte. Tant que le bureau ne l'a pas allumée dans la configuration du club, ses routes répondent introuvable et le portail répond « Prochaine soirée bientôt annoncée ».

---

## 4. Scénarios d'Acceptation (Gherkin)

```gherkin
# language: fr

Fonctionnalité: Soirée blackminton rattachée à l'agenda

  Scénario: Créer un rendez-vous blackminton crée la soirée
    Étant donné un organisateur dans l'agenda de l'admin
    Quand il crée un rendez-vous de catégorie « Soirée blackminton » le 16/01/2027
    Alors une soirée est créée avec les réglages par défaut
    Et l'inscription de l'agenda réservée aux adhérents est « aucune » pour ce rendez-vous

  Scénario: Le portail affiche la prochaine soirée publiée
    Étant donné une soirée publiée le 16/01/2027 dont les inscriptions sont ouvertes
    Quand un visiteur ouvre le portail le 05/01/2027
    Alors il voit la soirée du 16/01/2027 et le bouton « S'inscrire »

  Scénario: Aucune soirée à venir
    Étant donné qu'aucune soirée publiée n'est à venir
    Quand un visiteur ouvre le portail
    Alors il lit « Prochaine soirée bientôt annoncée »

  Scénario: Un changement de prix ne touche pas les paiements passés
    Étant donné un joueur qui a payé 8 € pour la formule « Les deux »
    Quand l'organisateur passe le prix de cette formule à 9 €
    Alors le paiement enregistré reste de 8 €

  Scénario: Le nombre d'inscrits ne s'affiche qu'à partir de 20
    Étant donné une soirée publiée avec 19 inscrits
    Quand un visiteur ouvre le portail
    Alors l'accueil ne dit pas combien de joueurs sont inscrits
    Et dès le 20e inscrit, il annonce « 20 joueurs déjà inscrits »

  Scénario: Un joueur payé écrit à l'organisateur pour annuler
    Étant donné une soirée dont l'adresse de l'organisateur est réglée
    Et un joueur dont l'inscription est déjà payée
    Quand il ouvre son inscription sur le portail
    Alors le portail l'invite à écrire à l'adresse de l'organisateur pour annuler
    Et sans adresse réglée, il donne l'adresse de contact du club
```
