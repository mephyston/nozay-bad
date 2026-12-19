# RF-BLK-004 : Accueil, paiement et comptabilité

## 1. Description et Objectif Métier

Tout se paie sur place, en espèces ou par SumUp. L'organisateur doit voir qui a payé sans changer d'application. Les bénévoles de la caisse doivent pouvoir encaisser aussi. Les deux écrans enregistrent donc la même donnée, et la compta reçoit une synthèse à la clôture de la soirée plutôt qu'une écriture par joueur.

---

## 2. Domaine Fonctionnel

- **Domaine** : blackminton (écritures posées par `accounting`, dans le lot de la clôture)
- **Agrégat / Entité clé** : Paiement, Soirée
- **Statut** : Draft

---

## 3. Définition de la Règle Métier

**Le montant dû** est le prix de la formule du joueur, au réglage du moment.

**Accueil par groupe.** L'organisateur cherche un nom et voit tout le groupe : l'inscripteur et les joueurs qu'il a inscrits, avec la formule, le montant dû et l'état de paiement de chacun, ainsi que le total. Il encaisse tout le groupe d'un coup ou chaque joueur séparément. Le paiement reste enregistré joueur par joueur.

**Modes de paiement.** Espèces, SumUp ou offert. Pour SumUp, l'écran ouvre l'application SumUp du téléphone avec le montant, par le même lien que la caisse. Le mode « offert » enregistre 0 €.

**Le paiement vaut pointage.** Un joueur payé, ou offert, est présent. Il n'y a pas de pointage séparé.

**Deux écrans, une seule donnée.** La page d'accueil de l'admin et l'écran « Accueil » de la caisse lisent et écrivent les mêmes paiements. Un joueur déjà payé ne peut pas l'être une deuxième fois, quel que soit l'écran.

**Changer de formule sur place.** Un joueur payé qui passe de « Tournoi » à « Les deux » doit la différence (3 € aux tarifs par défaut). Elle est enregistrée comme un paiement complémentaire. Un niveau est alors demandé s'il n'en avait pas.

**Annuler un paiement.** Un organisateur annule un paiement saisi par erreur tant que la soirée n'est pas clôturée.

**Clôture de la soirée.** Un organisateur clôture la soirée depuis l'admin. Ensuite, plus aucun paiement n'est possible. La clôture pose en comptabilité, dans le même lot :

| Fait | Écriture |
|---|---|
| Total des paiements en espèces | Recette sur le compte de caisse, dans la catégorie de la soirée |
| Total des paiements SumUp | Recette sur le compte SumUp, dans la catégorie de la soirée |
| Paiements offerts | Aucune écriture |

Les écritures portent la date de la soirée. La catégorie est celle des réglages, « Blackminton » par défaut. La clôture est refusée si la catégorie ou les comptes ne sont pas réglés.

**Pas d'article de buvette.** On ne vend pas la soirée comme un article de la caisse, sinon les deux sources donneraient deux vérités.

---

## 4. Scénarios d'Acceptation (Gherkin)

```gherkin
# language: fr

Fonctionnalité: Accueil et paiement à la soirée blackminton

  Scénario: Encaisser un groupe
    Étant donné Marc inscrit à « Les deux » avec sa fille Jade inscrite à « Tournoi »
    Quand l'organisateur cherche « Marc » et encaisse le groupe en espèces
    Alors Marc est payé 8 € et Jade 5 €, en espèces
    Et tous deux sont présents

  Scénario: Le même joueur n'est pas payé deux fois
    Étant donné Léa payée par SumUp depuis la caisse
    Quand l'organisateur tente de l'encaisser depuis l'admin
    Alors l'admin affiche que Léa a déjà payé par SumUp

  Scénario: Passer à la formule « Les deux » sur place
    Étant donné Léa payée 5 € pour « Tournoi »
    Quand l'organisateur passe Léa à « Les deux »
    Alors 3 € restent dus pour Léa

  Scénario: Clôture de la soirée
    Étant donné 120 € encaissés en espèces, 80 € par SumUp et 2 joueurs offerts
    Quand l'organisateur clôture la soirée
    Alors une recette de 120 € est posée sur le compte de caisse dans la catégorie « Blackminton »
    Et une recette de 80 € est posée sur le compte SumUp dans la catégorie « Blackminton »
    Et plus aucun paiement n'est accepté pour cette soirée

  Scénario: Clôture sans catégorie réglée
    Étant donné une soirée sans catégorie comptable
    Quand l'organisateur la clôture
    Alors la clôture est refusée avec « Choisissez la catégorie comptable de la soirée »
```
