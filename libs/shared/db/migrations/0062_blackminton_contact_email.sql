-- Adresse de l'organisateur d'une soirée (RF-BLK-001) : un joueur déjà payé y écrit pour annuler. Vide, le portail donne l'adresse de contact du club.
ALTER TABLE `blackminton_evenings` ADD `contact_email` text;
