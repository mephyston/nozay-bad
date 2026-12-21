-- Soirée blackminton (RF-BLK-001 à 008).
--
-- Une soirée annuelle en lumière noire, ouverte aux externes : inscriptions sur son propre
-- portail, équipes, accueil et paiement sur place, tournoi. Elle est rattachée à un
-- rendez-vous de l'agenda par son identifiant, sans clé étrangère : le domaine ne dépend
-- pas de l'agenda, c'est l'API qui compose les deux.
--
-- La fonctionnalité du club arrive éteinte : le bureau l'allume quand le portail est prêt.
--
-- Migration additive. Un retour arrière ignore les quatre tables, les droits et le réglage ajoutés.
CREATE TABLE `blackminton_evenings` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`event_id` integer NOT NULL,
	`free_play_price_cents` integer DEFAULT 500 NOT NULL,
	`tournament_price_cents` integer DEFAULT 500 NOT NULL,
	`both_price_cents` integer DEFAULT 800 NOT NULL,
	`free_play_starts_at` text DEFAULT '17:30' NOT NULL,
	`free_play_ends_at` text DEFAULT '20:00' NOT NULL,
	`tournament_starts_at` text DEFAULT '20:00' NOT NULL,
	`tournament_ends_at` text DEFAULT '22:30' NOT NULL,
	`registration_opens_at` text,
	`registration_closes_at` text,
	`onsite_limit_at` text DEFAULT '19:45' NOT NULL,
	`courts` integer DEFAULT 7 NOT NULL,
	`match_minutes` integer DEFAULT 12 NOT NULL,
	`revenue_category_id` integer,
	`rules_html` text,
	`closed_at` integer,
	`erased_at` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT `blackminton_evenings_prices_check` CHECK (`free_play_price_cents` >= 0 AND `tournament_price_cents` >= 0 AND `both_price_cents` >= 0),
	CONSTRAINT `blackminton_evenings_courts_check` CHECK (`courts` >= 1 AND `match_minutes` >= 1)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `blackminton_evenings_event_id_unique` ON `blackminton_evenings` (`event_id`);
--> statement-breakpoint
CREATE TABLE `blackminton_teams` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`evening_id` integer NOT NULL,
	`name` text NOT NULL,
	`name_key` text NOT NULL,
	`code` text NOT NULL,
	`completable` integer DEFAULT false NOT NULL,
	`captain_player_id` integer,
	`formed_by_organizer` integer DEFAULT false NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`evening_id`) REFERENCES `blackminton_evenings`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `blackminton_teams_code_unique` ON `blackminton_teams` (`code`);
--> statement-breakpoint
CREATE UNIQUE INDEX `blackminton_teams_name_idx` ON `blackminton_teams` (`evening_id`,`name_key`);
--> statement-breakpoint
CREATE TABLE `blackminton_players` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`evening_id` integer NOT NULL,
	`registrant_id` integer,
	`first_name` text NOT NULL,
	`last_name` text NOT NULL,
	`email` text,
	`is_minor` integer DEFAULT false NOT NULL,
	`formula` text NOT NULL,
	`level` text,
	`team_id` integer,
	`photo_consent` integer DEFAULT false NOT NULL,
	`terms_accepted_at` integer,
	`added_on_site` integer DEFAULT false NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`evening_id`) REFERENCES `blackminton_evenings`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`registrant_id`) REFERENCES `blackminton_players`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`team_id`) REFERENCES `blackminton_teams`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT `blackminton_players_email_check` CHECK (`is_minor` = 1 OR `email` IS NOT NULL),
	CONSTRAINT `blackminton_players_minor_check` CHECK (`is_minor` = 0 OR (`email` IS NULL AND `registrant_id` IS NOT NULL)),
	CONSTRAINT `blackminton_players_level_check` CHECK (`formula` = 'free_play' OR `level` IS NOT NULL),
	CONSTRAINT `blackminton_players_team_check` CHECK (`formula` <> 'free_play' OR `team_id` IS NULL)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `blackminton_players_email_idx` ON `blackminton_players` (`evening_id`,`email`);
--> statement-breakpoint
CREATE INDEX `blackminton_players_team_idx` ON `blackminton_players` (`team_id`);
--> statement-breakpoint
CREATE INDEX `blackminton_players_registrant_idx` ON `blackminton_players` (`registrant_id`);
--> statement-breakpoint
CREATE TABLE `blackminton_payments` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`evening_id` integer NOT NULL,
	`player_id` integer NOT NULL,
	`amount_cents` integer NOT NULL,
	`method` text NOT NULL,
	`formula` text NOT NULL,
	`recorded_by` text NOT NULL,
	`cancelled_at` integer,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`evening_id`) REFERENCES `blackminton_evenings`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`player_id`) REFERENCES `blackminton_players`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT `blackminton_payments_amount_check` CHECK (`amount_cents` >= 0 AND (`method` <> 'offered' OR `amount_cents` = 0))
);
--> statement-breakpoint
CREATE INDEX `blackminton_payments_player_idx` ON `blackminton_payments` (`player_id`);
--> statement-breakpoint
CREATE INDEX `blackminton_payments_evening_idx` ON `blackminton_payments` (`evening_id`);
--> statement-breakpoint
INSERT OR IGNORE INTO `role_permissions` (`role`, `permission`, `created_at`) VALUES
  ('president', 'blackminton:evenings:read', CAST(strftime('%s','now') AS INTEGER)),
  ('president', 'blackminton:evenings:write', CAST(strftime('%s','now') AS INTEGER)),
  ('tresorier', 'blackminton:evenings:read', CAST(strftime('%s','now') AS INTEGER)),
  ('tresorier', 'blackminton:evenings:write', CAST(strftime('%s','now') AS INTEGER)),
  ('secretaire', 'blackminton:evenings:read', CAST(strftime('%s','now') AS INTEGER)),
  ('secretaire', 'blackminton:evenings:write', CAST(strftime('%s','now') AS INTEGER)),
  ('communication', 'blackminton:evenings:read', CAST(strftime('%s','now') AS INTEGER)),
  ('communication', 'blackminton:evenings:write', CAST(strftime('%s','now') AS INTEGER));
--> statement-breakpoint
INSERT OR IGNORE INTO `club_features` (`feature`, `enabled`, `updated_at`) VALUES ('blackminton', 0, CAST(strftime('%s', 'now') AS integer));
