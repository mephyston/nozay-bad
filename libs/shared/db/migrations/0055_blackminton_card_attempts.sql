-- Encaissement SumUp à l'accueil de la soirée blackminton, depuis l'application caisse (RF-BLK-004).
--
-- Chaque envoi vers l'application SumUp garde son identifiant, son montant et les joueurs
-- qu'il règle. Les paiements n'entrent qu'après relecture chez SumUp, qui seul fait foi.
--
-- Migration additive. Un retour arrière ignore la table.
CREATE TABLE `blackminton_card_attempts` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`evening_id` integer NOT NULL,
	`foreign_tx_id` text NOT NULL,
	`items` text NOT NULL,
	`amount_cents` integer NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`anomaly` text,
	`transaction_code` text,
	`created_by` text NOT NULL,
	`created_at` integer NOT NULL,
	`checked_at` integer,
	FOREIGN KEY (`evening_id`) REFERENCES `blackminton_evenings`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `blackminton_card_attempts_foreign_tx_id_unique` ON `blackminton_card_attempts` (`foreign_tx_id`);
--> statement-breakpoint
CREATE INDEX `blackminton_card_attempts_evening_idx` ON `blackminton_card_attempts` (`evening_id`);
--> statement-breakpoint
CREATE INDEX `blackminton_card_attempts_status_idx` ON `blackminton_card_attempts` (`status`);
