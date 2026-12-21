-- Le tournoi de la soirée blackminton (RF-BLK-006, RF-BLK-007) : deux poules qui s'affrontent,
-- des tours tirés au fil des résultats, puis des finales de classement.
--
-- Migration additive. Un retour arrière ignore les tables.
CREATE TABLE `blackminton_tournaments` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`evening_id` integer NOT NULL,
	`rounds` integer NOT NULL,
	`current_round` integer DEFAULT 1 NOT NULL,
	`draw_token` text NOT NULL,
	`launched_by` text NOT NULL,
	`launched_at` integer NOT NULL,
	FOREIGN KEY (`evening_id`) REFERENCES `blackminton_evenings`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `blackminton_tournaments_evening_id_unique` ON `blackminton_tournaments` (`evening_id`);
--> statement-breakpoint
CREATE TABLE `blackminton_entries` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`evening_id` integer NOT NULL,
	`team_id` integer NOT NULL,
	`pool` text NOT NULL,
	`seed` integer NOT NULL,
	`withdrawn_at` integer,
	FOREIGN KEY (`evening_id`) REFERENCES `blackminton_evenings`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`team_id`) REFERENCES `blackminton_teams`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `blackminton_entries_team_id_unique` ON `blackminton_entries` (`team_id`);
--> statement-breakpoint
CREATE INDEX `blackminton_entries_evening_idx` ON `blackminton_entries` (`evening_id`);
--> statement-breakpoint
CREATE TABLE `blackminton_matches` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`evening_id` integer NOT NULL,
	`round` integer NOT NULL,
	`position` integer NOT NULL,
	`final_rank` integer,
	`team_a_id` integer NOT NULL,
	`team_b_id` integer NOT NULL,
	`court` integer,
	`score_a` integer,
	`score_b` integer,
	`forfeit` integer DEFAULT false NOT NULL,
	`scored_by` text,
	`scored_at` integer,
	FOREIGN KEY (`evening_id`) REFERENCES `blackminton_evenings`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`team_a_id`) REFERENCES `blackminton_teams`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`team_b_id`) REFERENCES `blackminton_teams`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "blackminton_matches_score_check" CHECK(("blackminton_matches"."score_a" IS NULL) = ("blackminton_matches"."score_b" IS NULL))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `blackminton_matches_slot_idx` ON `blackminton_matches` (`evening_id`,`round`,`position`);
