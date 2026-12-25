-- Actualité à la une de l'espace adhérent : instant d'épinglage, vide sinon. Un seul article à la fois, épingle valable 30 jours.
ALTER TABLE `cms_posts` ADD `pinned_at` integer;
