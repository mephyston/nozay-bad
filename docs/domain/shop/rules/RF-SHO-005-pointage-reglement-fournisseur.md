# RF-SHO-005 : Pointage du règlement au fournisseur

## 1. Description et Objectif Métier
Certains articles sont fournis ligne par ligne par un prestataire qui facture le club chaque mois : le cordeur envoie la liste des raquettes cordées. Le bureau règle ce relevé, puis **pointe** les commandes correspondantes comme réglées au fournisseur. Une ligne pointée ne doit pas être payée une seconde fois sur un relevé suivant.

---

## 2. Domaine Fonctionnel
- **Domaine** : shop
- **Agrégat / Entité clé** : Commande (`supplier_settled_at`)
- **Statut** : Validé

---

## 3. Définition de la Règle Métier
- Le pointage vaut pour toutes les catégories ; il sert d'abord aux cordages.
- Il est indépendant du parcours de la commande : une raquette cordée se règle au cordeur même si l'adhérent ne l'a pas encore payée ni reprise. Le statut de la commande n'est pas modifié.
- Seule une commande **validée** (`awaiting_payment`, `paid`, `delivered`) se pointe : une demande en attente, refusée ou annulée n'a rien coûté au fournisseur.
- Le pointage se fait en lot (les lignes du relevé, cochées dans l'écran des commandes) ou ligne par ligne. Un lot est **tout ou rien** : une commande introuvable ou non validée refuse tout le lot.
- La date de pointage est celle du jour. Une ligne déjà pointée garde sa date : repointer ne la réécrit pas.
- Le pointage se retire, quel que soit le statut de la commande, pour corriger une erreur.
- Aucune écriture comptable n'est produite : la facture du fournisseur passe par la comptabilité. Pas de garde sur la clôture d'exercice.
- Acte de trésorerie : permission `shop:payments:write`, comme l'encaissement.
- L'écran des commandes filtre « à régler au fournisseur » (validées non pointées) et « réglées au fournisseur » ; l'export CSV porte la date de règlement.

---

## 4. Scénarios d'Acceptation (Gherkin)

```gherkin
# language: fr

Fonctionnalité: Pointer les commandes réglées au fournisseur

  Scénario: Pointer les lignes du relevé du cordeur
    Étant donné trois commandes de cordage validées, dont une non encore payée par l'adhérent
    Quand le trésorier les pointe réglées au fournisseur
    Alors les trois commandes portent la date du jour comme date de règlement au fournisseur
    Et leur statut est inchangé

  Scénario: Une ligne déjà pointée garde sa date
    Étant donné une commande pointée réglée au fournisseur le 31/10/2026
    Quand le trésorier la pointe de nouveau avec d'autres lignes
    Alors elle reste réglée au 31/10/2026

  Scénario: Retirer un pointage posé par erreur
    Étant donné une commande pointée réglée au fournisseur
    Quand le trésorier retire le pointage
    Alors la commande redevient à régler au fournisseur

  Scénario: Une demande non validée refuse tout le lot
    Étant donné une commande livrée et une demande refusée
    Quand le trésorier pointe les deux réglées au fournisseur
    Alors le pointage est refusé
    Et aucune des deux commandes n'est pointée
```
