-- Le portail blackminton ne parle plus d'équipe (RF-BLK-002, RF-BLK-003) : on y déclare qui
-- vient et qui joue ensemble ; les équipes naissent dans l'admin, à la formation (RF-BLK-005).
--
-- `team_wish`, porté par celui qui a ouvert le groupe : `own` = le groupe joue seul, sans être
-- complété ; `open` = il accepte d'être complété.
--
-- Les équipes créées depuis le portail avant ce changement sont dissoutes : leurs joueurs
-- repassent en recherche d'équipe. Une équipe déjà engagée dans un tournoi reste.
-- Aucune vraie soirée n'a encore eu lieu.
ALTER TABLE `blackminton_players` ADD `team_wish` text DEFAULT 'open' NOT NULL CHECK (`team_wish` IN ('own', 'open'));
--> statement-breakpoint
UPDATE `blackminton_players` SET `team_id` = NULL
WHERE `team_id` IN (
  SELECT `id` FROM `blackminton_teams`
  WHERE `formed_by_organizer` = 0 AND `id` NOT IN (SELECT `team_id` FROM `blackminton_entries`)
);
--> statement-breakpoint
DELETE FROM `blackminton_teams`
WHERE `formed_by_organizer` = 0 AND `id` NOT IN (SELECT `team_id` FROM `blackminton_entries`);
