# Domaine Métier : Shop (Boutique)

Le domaine **Shop** gère le catalogue des produits (volants, maillots, cordages, textiles), la prise de commandes par les adhérents, la gestion du stock et l'historique des ventes de la boutique du club.

---

## Dictionnaire de Données & Glossaire Métier

| Terme Métier | Définition & Contexte | Type / Exemple |
|---|---|---|
| **Produit** | Article en vente dans la boutique du club (ex: Boîte de volants, Maillot officiel). Porte le nom, la catégorie, la description et l'image. | `Entity` (`id`, `name`, `productCategoryId`, `priceCents`, `stock`, `description`, `imageKey`) |
| **Déclinaison** | Produit rattaché à un parent (`parentId`) et distingué par un libellé (« L », « 12 ans »). Garde son prix, son stock et son état ; hérite nom et catégorie. C'est elle que la commande référence. Un seul niveau. | `Entity` (`parentId`, `variantLabel`) |
| **Famille** | Un produit et ses déclinaisons, tels que la vitrine les affiche : une carte. Un produit qui a des déclinaisons ne se commande pas lui-même. | `Value Object` (vitrine) |
| **Image de produit** | Clé de la médiathèque (`media/<empreinte>/<fichier>`), réduite au dépôt, servie par le site public sous `/media/…`. Portée par le produit, jamais par une déclinaison. | `string` (`imageKey`) |
| **Catégorie Produit** | Famille d'articles réglée par le club (Volants, Cordages, Textiles…), rattachée à une catégorie comptable. Modifiable sur un produit à tout moment. | `Entity` (`product_categories`) |
| **Commande** | Ensemble d'articles réservés ou achetés par un adhérent. | `Aggregate` (`id`, `memberId`, `totalAmount`, `status`) |
| **Ligne de Commande** | Quantité et prix unitaire d'un produit donné au sein d'une commande. | `Value Object` (`productId`, `quantity`, `unitPrice`) |
| **Statut de Commande** | État du cycle de vie de la commande : `created` (créée), `awaiting_payment` (en attente de paiement), `paid` (payée), `delivered` (livrée), `rejected` (refusée), `cancelled` (annulée). | `Enum` |
| **Motif de refus** | Explication facultative donnée par le bureau en refusant une commande, montrée à l'adhérent et reprise dans la notification. 500 caractères au plus. | `string` (`rejection_reason`) |
| **Validation** | Acceptation de la demande par le bureau. Réserve le stock, n'écrit rien en comptabilité. | `Transition` (`created` → `awaiting_payment`) |
| **Encaissement** | Enregistrement du règlement. Seul acte qui écrit une recette au grand livre. | `Transition` (`awaiting_payment` → `paid`) |
| **Retrait** | Annulation d'une commande par l'adhérent lui-même, depuis son espace, tant qu'elle n'est pas validée. Aboutit à `cancelled`, sans mouvement de stock. | `Transition` (`created` → `cancelled`) |
| **Remise** | Remise de l'article à l'adhérent. Sans effet sur le stock ni la comptabilité ; dit au bureau ce qui reste à distribuer. Se défait (`delivered` → `paid`). | `Transition` (`paid` → `delivered`) |
| **Date de remise** | Date à laquelle l'article a été remis. | `date` (`delivered_at`) |
| **Règlement au fournisseur** | Pointage par le bureau d'une commande validée dont l'article a été payé au prestataire (le cordeur, sur son relevé mensuel). Indépendant du statut de la commande ; évite de régler deux fois la même ligne. Se retire. | `date` (`supplier_settled_at`) |
| **Date de mise en attente** | Date à laquelle la commande est passée en attente de paiement. Point de départ des relances. | `date` (`awaiting_payment_since`) |
| **Relance** | Notification hebdomadaire adressée à l'adhérent dont une commande attend son règlement depuis plus de sept jours. | `Notification` (catégorie `reminder`) |
| **Mouvement de Stock** | Variation du stock disponible (entrée réassort, sortie vente, ajustement inventaire). | `Event` / `Record` (`productId`, `delta`, `reason`) |

---

## Règles Fonctionnelles du Domaine

- [RF-SHO-001 : Passage et Validation de Commande](./rules/RF-SHO-001-passer-commande.md)
- [RF-SHO-002 : Gestion du Stock et Alertes Réassort](./rules/RF-SHO-002-gestion-stock.md)
- [RF-SHO-003 : Cycle de vie et Paiement d'une Commande](./rules/RF-SHO-003-workflow-paiement-commande.md)
- [RF-SHO-004 : Déclinaisons, image et suppression d'un produit](./rules/RF-SHO-004-declinaisons-et-suppression-produit.md)
- [RF-SHO-005 : Pointage du règlement au fournisseur](./rules/RF-SHO-005-pointage-reglement-fournisseur.md)
