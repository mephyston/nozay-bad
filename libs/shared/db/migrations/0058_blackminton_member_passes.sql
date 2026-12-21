-- Un adhérent connecté à son espace entre sur le portail blackminton sans second code
-- (RF-BLK-002). L'espace adhérent obtient un passe à usage unique, valable deux minutes ; le
-- portail l'échange contre l'adresse de l'adhérent et ouvre sa session. Seule l'empreinte
-- SHA-256 du passe est gardée.
CREATE TABLE `blackminton_member_passes` (
	`code_hash` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`expires_at` integer NOT NULL,
	`used_at` integer,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `blackminton_member_passes_expires_idx` ON `blackminton_member_passes` (`expires_at`);
