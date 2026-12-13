---
title: "Notes de frais"
description: "Traiter les demandes de remboursement des bénévoles, de la saisie au remboursement."
category: "comptabilite"
order: 8
---

Une **note de frais** est une demande de remboursement pour un achat effectué pour le compte du club. L'écran se trouve dans **Comptabilité → Notes de frais** et présente deux listes : les demandes **en attente** et l'**historique** (validées et refusées), toutes deux avec une recherche libre sur le numéro, le demandeur et le motif.

Chaque note porte un **numéro** (par exemple **NDF-0021**), affiché dans les deux listes. Reportez-le dans le libellé du virement : il permet de retrouver la note depuis le relevé bancaire. Il ne change jamais, et celui d'une note supprimée n'est pas réutilisé : la suite peut donc avoir des trous.
## D'où viennent les demandes

- **De l'adhérent** — depuis son espace, s'il y a été **autorisé** depuis sa fiche. Voir [Fiche d'un adhérent](/admin/help/fiche-adherent).
- **Du bureau** — le bouton de saisie permet d'enregistrer une note au nom d'un adhérent, avec le même formulaire.

Une note comporte : le **demandeur**, une **catégorie de dépense**, un **montant**, une **description**, et de **un à cinq justificatifs** : des photos (allégées automatiquement) ou des **PDF**, chacun limité à **800 Ko**. Un déplacement (péage, carburant, repas) tient ainsi dans une seule note. Plusieurs fichiers peuvent être choisis d'un coup ; la croix d'une vignette la retire avant l'envoi ; les catégories marquées « masquée pour les notes de frais » n'apparaissent pas dans la liste proposée.

## Traiter une demande

Une note en attente peut être :

- **Consultée** — **Voir** ouvre les justificatifs en grand, avec leur nombre entre parenthèses quand il y en a plusieurs ; les flèches passent de l'un à l'autre (un PDF s'ouvre dans le lecteur du navigateur) ;
- **Modifiée** — montant, catégorie, description, demandeur, saison d'affectation, et les **justificatifs** : toucher une vignette l'ouvre, sa croix la retire, **Ajouter une pièce** en joint une autre. Une note garde toujours au moins un justificatif ;
- **Remboursée** ou **refusée**.

**Rembourser** demande d'abord comment l'argent est rendu :

- **Par virement** — l'écriture de dépense part du compte bancaire. Le virement apparaîtra ensuite sur le relevé et se rattachera à cette écriture lors du [rapprochement bancaire](/admin/help/rapprochement-bancaire) ;
- **En espèces** — l'écriture part de la **Caisse**, en espèces. Le solde de la caisse baisse d'autant : il n'y a rien à saisir de plus.

L'écriture est libellée « Remboursement frais – *demandeur* – *description* », rattachée à l'adhérent et imputée à la catégorie choisie.

Un refus laisse la demande dans l'historique sans écrire quoi que ce soit en comptabilité.

Dans les deux cas, **l'adhérent est notifié** sur son téléphone s'il a activé les notifications.

## Revenir sur une décision

**Annuler la validation** remet la note en attente et **supprime l'écriture comptable** créée. Si cette écriture était rapprochée d'une ligne bancaire et qu'aucune autre écriture ne la couvrait, la ligne bancaire repasse en attente.

## Ce qui est refusé

Toute action — dépôt, modification, validation, refus, annulation — est refusée dès lors que la saison concernée est **clôturée**. Réaffecter une note vers une saison clôturée l'est également. Enfin, le serveur revérifie au dépôt que l'adhérent est bien autorisé : retirer l'autorisation prend effet immédiatement.

> [!NOTE]
> Les droits sont séparés : *saisir et modifier* d'un côté, *valider, refuser et annuler* de l'autre. Un trésorier dispose des deux, la présidence uniquement du second.
