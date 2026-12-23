-- Heure à laquelle un match reçoit son terrain (RF-BLK-007) : le chronomètre de la table de marque en part. Vide pour les matchs déjà joués.
ALTER TABLE `blackminton_matches` ADD `court_at` integer;
