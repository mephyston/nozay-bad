-- Pointage du règlement au fournisseur, ligne de commande par ligne de commande.
-- Le cordeur facture chaque mois les raquettes cordées : une commande pointée réglée
-- ne doit pas être payée une seconde fois. Colonne nullable, ajout sans reprise.
ALTER TABLE `orders` ADD `supplier_settled_at` text;
