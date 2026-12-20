-- Rôle « Caissier·ère » et droit d'encaisser à l'accueil de la soirée blackminton (RF-BLK-004).
--
-- Un bénévole tient l'accueil depuis l'admin, sur son téléphone : il voit les inscrits et
-- encaisse en espèces, sans rien organiser. Les rôles qui organisent la soirée gardent
-- l'encaissement. Offrir un joueur reste un acte d'organisateur.
--
-- Bloc généré depuis ROLE_PERMISSIONS (libs/domains/iam/shared/roles.ts) :
-- `libs/migrations.test.ts` rejoue les migrations et compare rôle par rôle.
--
-- Migration additive. Un retour arrière ignore le rôle et le droit ajoutés.
INSERT OR IGNORE INTO `role_permissions` (`role`, `permission`, `created_at`) VALUES
  ('president', 'blackminton:payments:write', CAST(strftime('%s','now') AS INTEGER)),
  ('tresorier', 'blackminton:payments:write', CAST(strftime('%s','now') AS INTEGER)),
  ('secretaire', 'blackminton:payments:write', CAST(strftime('%s','now') AS INTEGER)),
  ('communication', 'blackminton:payments:write', CAST(strftime('%s','now') AS INTEGER)),
  ('caissier', 'dashboard:overview:read', CAST(strftime('%s','now') AS INTEGER)),
  ('caissier', 'help:docs:read', CAST(strftime('%s','now') AS INTEGER)),
  ('caissier', 'blackminton:evenings:read', CAST(strftime('%s','now') AS INTEGER)),
  ('caissier', 'blackminton:payments:write', CAST(strftime('%s','now') AS INTEGER));
