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

**Modes de paiement.** Espèces, SumUp ou offert. Le mode « offert » enregistre 0 €.

**Qui encaisse, et où.**

- **L'application caisse** tient l'accueil : elle encaisse en espèces ou par SumUp. Pour SumUp, elle ouvre l'application SumUp du téléphone avec le montant, par le même lien que la buvette, et relit le paiement chez SumUp au retour.
- **L'admin** sert à voir qui est là et, au besoin, à encaisser en espèces. Elle ne propose pas SumUp : installée en application (PWA), elle ne reçoit pas le retour de l'application SumUp.
- **Le rôle « Caissier·ère »** de l'admin donne accès à la liste des inscrits et à l'encaissement en espèces, rien d'autre. Il y arrive par l'entrée de menu « Soirée blackminton », qui ouvre la prochaine soirée de l'agenda.
- **La liste des inscrits** (caisse et admin) colore chaque ligne selon le paiement : vert réglé ou offert, orange un reste à payer ou un trop-perçu à rendre, rouge rien de payé. Un filtre la réduit aux inscrits « À régler » ou « Réglés ».
- **Offrir** est une décision d'organisateur : le rôle Caissier·ère ne le peut pas, la caisse non plus. Corriger, ajouter ou retirer un joueur et annuler un paiement restent aussi aux organisateurs.

**SumUp à la caisse.** L'écran « Soirée » de la caisse fige, à l'envoi, les joueurs cochés et leur dû, puis ouvre l'application SumUp avec le total. Rien n'est payé avant la relecture chez SumUp, au retour de son application, à la demande du bénévole (« Vérifier le paiement »), à chaque ouverture de l'écran, et toutes les 5 minutes par le serveur pendant 24 h.

- Paiement acquis au bon montant : chaque joueur reçoit un paiement SumUp de son dû.
- SumUp ne connaît pas le paiement 2 minutes après l'envoi : il n'a pas abouti, on peut relancer. Un paiement qui apparaîtrait plus tard est encore rattaché.
- Montant différent : rien n'est enregistré, la caisse demande de rembourser dans l'application SumUp.
- Joueur réglé entre-temps (en espèces depuis l'admin, par exemple) ou soirée clôturée : il n'est pas payé deux fois, et la caisse signale le trop-perçu à rembourser.

**Le paiement vaut pointage.** Un joueur payé, ou offert, est présent. Il n'y a pas de pointage séparé.

**Deux écrans, une seule donnée.** La page d'accueil de l'admin et l'écran « Accueil » de la caisse lisent et écrivent les mêmes paiements. Un joueur déjà payé ne peut pas l'être une deuxième fois, quel que soit l'écran.

**Changer de formule sur place.** Un joueur payé qui passe de « Tournoi » à « Les deux » doit la différence (3 € aux tarifs par défaut). Elle est enregistrée comme un paiement complémentaire. Un niveau est alors demandé s'il n'en avait pas.

**Annuler un paiement.** Un organisateur annule un paiement saisi par erreur tant que la soirée n'est pas clôturée.

**Clôture de la soirée.** Le trésorier, et lui seul parmi les organisateurs, clôture la soirée depuis l'admin. Ensuite, plus aucun paiement n'est possible. La clôture pose en comptabilité, dans le même lot :

| Fait | Écriture |
|---|---|
| Total des paiements en espèces | Recette sur le compte de caisse, dans la catégorie de la soirée |
| Total des paiements SumUp | Recette sur le compte SumUp, dans la catégorie de la soirée |
| Paiements offerts | Aucune écriture |

Les écritures portent la date de la soirée et la référence `BLK-<soirée>`. La catégorie et les deux moyens de paiement sont ceux des réglages (RF-BLK-001). La clôture est refusée sans catégorie, ou sans le moyen de paiement d'un total non nul. Le bouton est en bas de l'onglet Réglages de l'admin. Un paiement saisi ou annulé pendant la clôture la fait échouer en entier : rien n'est posé, la soirée reste ouverte.

**Après la clôture.** La caisse n'encaisse plus et n'ajoute plus personne ; l'admin ne modifie plus ni les inscrits, ni les équipes, ni les scores. On clôture donc une fois les finales jouées.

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

  Scénario: Le rôle Caissier·ère encaisse sans organiser
    Étant donné un bénévole qui n'a que le rôle « Caissier·ère »
    Quand il ouvre le groupe de Marc depuis le menu « Soirée blackminton »
    Alors il peut encaisser Marc en espèces
    Mais il ne peut ni l'offrir, ni le modifier, ni annuler un paiement

  Scénario: Pas de SumUp dans l'admin
    Quand un organisateur ouvre l'accueil d'un groupe dans l'admin
    Alors il encaisse en espèces ou offre, et SumUp n'est proposé que dans l'application caisse

  Scénario: Payer par SumUp depuis la caisse
    Étant donné Marc et sa fille Jade, qui doivent 13 €
    Quand le bénévole encaisse leur groupe par SumUp et que SumUp confirme 13 €
    Alors Marc est payé 8 € et Jade 5 €, par SumUp

  Scénario: Payé en espèces pendant que SumUp tournait
    Étant donné un paiement SumUp de 5 € lancé pour Léa
    Et Léa encaissée en espèces depuis l'admin entre-temps
    Quand SumUp confirme les 5 €
    Alors Léa n'a qu'un paiement, en espèces
    Et la caisse signale 5 € à rembourser dans l'application SumUp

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
