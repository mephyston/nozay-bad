# RF-BLK-008 : Données personnelles et pages légales

## 1. Description et Objectif Métier

Le portail collecte des noms, des courriels et des niveaux de personnes extérieures au club, dont des mineurs. Il doit dire ce qu'il en fait, ne les garder que le temps nécessaire, et faire accepter les règles de la soirée avant l'inscription.

---

## 2. Domaine Fonctionnel

- **Domaine** : blackminton
- **Agrégat / Entité clé** : Joueur, Soirée
- **Statut** : Draft

---

## 3. Définition de la Règle Métier

**Pages du portail**, reliées en pied de page :

| Page | Contenu | Source |
|---|---|---|
| Mentions légales | Éditeur (le club, son adresse, son contact) et hébergeur (Cloudflare) | Code du portail, informations lues dans les réglages du club |
| Politique de confidentialité | Données collectées, finalité, durée de conservation (3 mois), sous-traitants (Cloudflare, Brevo), droits et contact | Code du portail, informations lues dans les réglages du club |
| Cookies | Seul un cookie de session est déposé, strictement nécessaire : pas de bandeau de consentement | Code du portail |
| Conditions d'inscription et règlement | Tarifs payables sur place, annulation libre jusqu'à la clôture, inscription d'autrui sous la responsabilité de l'inscripteur, responsabilité, déroulé et règles du tournoi | Texte modifiable dans les réglages de la soirée |

Aucune page ne nomme le club en dur.

**Acceptation.** L'inscription exige la case « J'accepte les conditions d'inscription et la politique de confidentialité ». L'inscripteur l'accepte pour les joueurs qu'il ajoute.

**Droit à l'image.** La case « J'accepte d'apparaître sur les photos publiées par le club » est facultative et décochée par défaut. Pour un mineur, c'est l'inscripteur qui la coche. L'organisateur voit la liste des joueurs qui n'ont pas consenti.

**Pas de CGV en v1.** Rien n'est vendu en ligne. Des CGV deviendront nécessaires avec un paiement en ligne.

**Effacement.** À partir de 3 mois après la soirée, un organisateur efface ses inscriptions depuis l'admin. Les noms, courriels, niveaux, consentements, joueurs et compositions d'équipe disparaissent. Seuls restent les montants déjà passés en compta et les noms d'équipe des matchs. L'effacement est refusé tant que la soirée n'est pas clôturée (RF-BLK-004).

---

## 4. Scénarios d'Acceptation (Gherkin)

```gherkin
# language: fr

Fonctionnalité: Données personnelles du portail blackminton

  Scénario: L'acceptation des conditions est obligatoire
    Quand un joueur valide son inscription sans cocher les conditions
    Alors l'inscription est refusée avec « Acceptez les conditions d'inscription pour continuer »

  Scénario: Le consentement photo est facultatif
    Quand un joueur s'inscrit sans cocher la case photos
    Alors son inscription est enregistrée
    Et il figure dans la liste « Pas de photo » de l'organisateur

  Scénario: Effacement trop tôt
    Étant donné une soirée du 16/01/2027
    Quand un organisateur demande l'effacement le 01/03/2027
    Alors l'effacement est refusé avec « Possible à partir du 16/04/2027 »

  Scénario: Effacement des inscriptions
    Étant donné une soirée clôturée du 16/01/2027
    Quand un organisateur efface les inscriptions le 20/04/2027
    Alors plus aucun nom ni courriel de joueur n'est conservé pour cette soirée
    Et les recettes comptables de la soirée sont intactes

  Scénario: Pas de bandeau cookies
    Quand un visiteur ouvre le portail
    Alors aucun bandeau de consentement n'est affiché
```
