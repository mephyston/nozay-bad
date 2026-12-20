# RF-IAM-003 : Rôles métier et séparation des tâches

## 1. Description et Objectif Métier

Les droits s'attribuent par fonction dans l'association, pas permission par permission. Un rôle correspond à un métier réel — présidence, trésorerie, secrétariat — et porte ce que ce métier exige, ni plus ni moins. L'objectif est qu'attribuer un accès soit une décision compréhensible par un bénévole, et relisible par le suivant.

---

## 2. Domaine Fonctionnel

- **Domaine** : iam
- **Agrégat / Entité clé** : Rôle (`ROLE_PERMISSIONS`)
- **Statut** : Validé

---

## 3. Définition de la Règle Métier

**Huit rôles, cumulables.** `super_admin`, `president`, `tresorier`, `secretaire`, `coach`, `communication`, `caissier`, `membre`. Un compte peut en porter plusieurs ; ses droits sont l'union des leurs. Une même personne assurant deux fonctions reçoit deux rôles, plutôt qu'un rôle sur mesure.

**Pas de permission à l'unité.** Le modèle n'accorde des droits que par rôle. Une liste de permissions par compte, en plus des rôles, recréerait exactement le désordre que ce modèle remplace : des droits attribués au cas par cas, impossibles à auditer d'un coup d'œil. Si un besoin ne rentre dans aucun rôle, c'est le rôle qu'on ajuste — et la modification est alors relue.

**La présidence n'écrit pas en comptabilité.** Elle dispose de la lecture intégrale et des actes de gouvernance : ouverture et clôture d'exercice, vote du budget, validation des notes de frais et des commandes, gestion des accès. Mais pas de la saisie comptable. C'est une séparation des tâches : le trésorier saisit, la présidence contrôle, et le grand livre reste imputable à une seule personne. Un club qui souhaite cumuler les deux fonctions ajoute une ligne (`...ACCOUNTING_FULL`) — et l'instantané de la matrice en fait un diff visible en revue.

**Seul le trésorier encaisse les commandes.** Encaisser une commande écrit une recette au grand livre, annuler l'encaissement la retire : c'est un acte comptable, pas une opération de boutique (`shop:payments:write`). Ni la présidence, ni l'entraîneur, ni le secrétariat ne l'accomplissent. Valider, refuser, annuler ou livrer une commande (`shop:orders:approve`) sont en revanche des décisions de gestion, partagées par l'entraîneur, le trésorier et la présidence.

**L'entraîneur équipe ses joueurs.** Il tient le catalogue de la boutique et passe des commandes pour les adhérents, dont il consulte le fichier sans pouvoir le modifier. Il valide, refuse ou annule les commandes, et remet l'article une fois qu'elles sont payées ; l'encaissement, qui écrit une recette au grand livre, reste à la trésorerie. C'était déjà l'usage sous l'ancien modèle, où la permission `shop:products` portait la mention « (Coach) » sans qu'aucun rôle ne l'incarne.

**La communication a son rôle.** Une notification part vers tous les téléphones du club ; le droit d'émission n'est jamais accordé implicitement. Il est attribué délibérément à la présidence, au secrétariat, et au rôle `communication`.

**`communication` ne voit que la communication.** Contenu du site et notifications, rien d'autre : ni finances, ni fichier des adhérents. Il existe pour confier la communication du club à un bénévole sans lui ouvrir le secrétariat, qui était jusqu'ici le seul autre porteur de ces droits — et qui donne accès au fichier des adhérents et aux attestations.

**`caissier` tient l'accueil de la soirée blackminton.** Il voit les inscrits et encaisse en espèces (`blackminton:payments:write`), rien d'autre. Offrir un joueur, le corriger, le retirer ou annuler un paiement restent aux organisateurs (`blackminton:evenings:write`). Il existe pour confier l'accueil à un bénévole, depuis son téléphone, sans lui ouvrir l'agenda ni l'organisation de la soirée.

**`membre` est un socle, pas un métier.** Il ne correspond à aucune fonction : c'est le rôle attribué à un compte créé sans rôle explicite, pour qu'il puisse ouvrir son tableau de bord sans détenir le moindre droit métier. D'où son libellé « Accès minimal » à l'écran.

**Seul `super_admin` peut usurper.** `iam:sessions:impersonate` est délibérément refusé à la présidence : l'usurpation est un outil de support technique, pas un attribut de gouvernance. Elle ne peut viser un autre super administrateur — c'est un outil de désescalade, jamais d'escalade — et le droit est revérifié à chaque requête sur l'identité réelle, si bien que retirer le rôle coupe une usurpation en cours.

**`super_admin` est calculé.** Il vaut la totalité du catalogue, et non un jeton spécial. Une permission nouvellement ajoutée lui revient donc automatiquement, tandis que chaque autre rôle doit être modifié explicitement.

---

## 4. Répartition

| | Accès minimal | Communication | Entraîneur | Secrétaire | Trésorier | Président | Super admin |
|---|---|---|---|---|---|---|---|
| Tableau de bord, aide | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Adhérents (lecture) | | | ✓ | ✓ | ✓ | ✓ | ✓ |
| Adhérents (écriture, fonctions au club) | | | | ✓ | | ✓ | ✓ |
| Adhérents (import Poona) | | | | ✓ | | | ✓ |
| Attestations CSE | | | | ✓ | ✓ | lecture | ✓ |
| Comptabilité (lecture) | | | | rapports | ✓ | ✓ | ✓ |
| Comptabilité (écriture) | | | | | ✓ | | ✓ |
| Exercices, budget (écriture) | | | | | ✓ | ✓ | ✓ |
| Notes de frais | | | | lecture | ✓ | lecture + validation | ✓ |
| Boutique (catalogue) | | | ✓ | ✓ | lecture | lecture | ✓ |
| Commandes (création) | | | ✓ | lecture | ✓ | lecture | ✓ |
| Commandes (validation, refus, remise) | | | ✓ | | ✓ | ✓ | ✓ |
| Commandes (encaissement) | | | | | ✓ | | ✓ |
| Notifications (émission) | | ✓ | | ✓ | lecture | ✓ | ✓ |
| Site public — pages, actualités | | ✓ | lecture | rédaction | lecture | ✓ | ✓ |
| Site public — médiathèque | | ✓ | | rédaction | | ✓ | ✓ |
| Site public — menus | | ✓ | lecture | ✓ | lecture | ✓ | ✓ |
| Site public — redirections | | ✓ | | lecture | | ✓ | ✓ |
| Créneaux | | ✓ | ✓ | lecture | lecture | ✓ | ✓ |
| Agenda | | ✓ | lecture | ✓ (sans suppression) | lecture | ✓ | ✓ |
| Agenda — liste des inscrits | | ✓ | | ✓ | | ✓ | ✓ |
| Interclubs — équipes | | | ✓ | lecture | | lecture | ✓ |
| Interclubs — classements, import | | | ✓ | lecture | | lecture | ✓ |
| Interclubs — compositions | | | ✓ | lecture | | lecture | ✓ |
| Aides IA | | | | | ✓ | ✓ | ✓ |
| Réglages (accueil) | | | ✓ | ✓ | ✓ | ✓ | ✓ |
| Gestion des accès | | | | | | ✓ | ✓ |
| Usurpation | | | | | | | ✓ |
| Soirée blackminton — organisation | | ✓ | | ✓ | ✓ | ✓ | ✓ |
| Soirée blackminton — encaissement en espèces | | ✓ | | ✓ | ✓ | ✓ | ✓ |

Le rôle **Caissier·ère** n'a pas de colonne : il ne porte que le tableau de bord, l'aide, la lecture de la soirée blackminton et l'encaissement en espèces à son accueil.

Trois lectures de ce tableau méritent d'être dites.

**Les menus relèvent de la rédaction, les redirections de l'arborescence.** Composer un menu suppose `cms:pages:write` — le secrétariat le fait donc. Modifier une redirection suppose `cms:nav:write`, qui lui est refusé : une adresse mal redirigée se paie en référencement, et cela reste à la commission Communication et à la présidence.

**L'entraîneur est le seul à écrire sur les interclubs.** Engager les équipes, désigner les capitaines, importer les classements et contrôler les compositions sont son métier. Le secrétariat et la présidence consultent ; la trésorerie n'a rien à y faire.

**La présidence désigne le bureau.** `members:members:write` lui est accordé pour les fonctions au club — nommer un président ou un trésorier est une décision d'assemblée générale. Faute d'une permission dédiée aux fonctions au club, ce droit ouvre aussi l'édition d'une fiche adhérent : contrepartie assumée, à revoir le jour où `members:functions:write` existera.

Cette répartition est la **définition d'origine**, figée par un instantané dans `libs/domains/iam/shared/roles.test.ts` : toute modification du code y apparaît comme un diff explicite. Les droits réellement appliqués sont modifiables depuis l'application (voir RF-IAM-004), et l'écran signale les rôles qui se sont écartés de cette définition.
