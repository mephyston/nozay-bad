-- Moyens de paiement de la clôture de la soirée (RF-BLK-004) : espèces et SumUp. Repris des réglages de la buvette, même caisse et même terminal.
ALTER TABLE `blackminton_evenings` ADD `cash_payment_method_id` integer;
--> statement-breakpoint
ALTER TABLE `blackminton_evenings` ADD `card_payment_method_id` integer;
--> statement-breakpoint
UPDATE `blackminton_evenings` SET `cash_payment_method_id` = (SELECT `cash_payment_method_id` FROM `buvette_settings` LIMIT 1), `card_payment_method_id` = (SELECT `card_payment_method_id` FROM `buvette_settings` LIMIT 1);
--> statement-breakpoint
-- Clôturer la soirée pose ses recettes au grand livre : un droit de trésorerie (RF-BLK-004). Bloc généré depuis ROLE_PERMISSIONS.
INSERT OR IGNORE INTO `role_permissions` (`role`, `permission`, `created_at`) VALUES
  ('tresorier', 'blackminton:evenings:close', CAST(strftime('%s','now') AS INTEGER));
