import { ALL_PERMISSIONS, type Permission } from './permissions';

/**
 * Libellés lisibles du catalogue de permissions.
 *
 * `accounting:ledger:delete` dit ce que fait le code ; « Supprimer une écriture »
 * dit ce qu'on accorde à quelqu'un. Un bénévole qui attribue un rôle doit pouvoir
 * juger sur le second. Un test vérifie que chaque permission a son libellé, pour
 * qu'aucune n'apparaisse à l'écran sous sa forme technique.
 */
export const PERMISSION_LABELS: Record<Permission, string> = {
  'members:members:read': 'Consulter les adhérents',
  'members:members:write': 'Modifier une fiche adhérent',
  'members:members:import': 'Importer les licences (Poona)',
  'members:members:export': 'Exporter les adresses mail des adhérents',
  'members:attestations:read': 'Consulter et générer les attestations CSE',
  'members:attestations:write': "Modifier le modèle et la signature d'attestation",

  'accounting:ledger:read': 'Consulter le grand livre',
  'accounting:ledger:write': 'Saisir une écriture',
  'accounting:ledger:delete': 'Supprimer une écriture',
  'accounting:invoices:read': 'Consulter les factures',
  'accounting:invoices:write': 'Créer et modifier une facture',
  'accounting:invoices:delete': 'Supprimer une facture',
  'accounting:bank:read': 'Consulter les relevés bancaires',
  'accounting:bank:import': 'Importer un relevé bancaire',
  'accounting:bank:reconcile': 'Rapprocher les opérations bancaires',
  'accounting:checks:read': 'Consulter les chèques et remises',
  'accounting:checks:write': 'Enregistrer un chèque ou une remise',
  'accounting:checks:delete': 'Supprimer un chèque ou une remise',
  'accounting:seasons:read': 'Consulter les exercices',
  'accounting:seasons:write': 'Créer et modifier un exercice',
  'accounting:seasons:close': 'Clôturer ou rouvrir un exercice',
  'accounting:budget:read': 'Consulter le budget',
  'accounting:budget:write': 'Voter et modifier le budget',
  'accounting:reports:read': 'Consulter les rapports financiers',
  'accounting:reports:export': 'Exporter les rapports (PDF, archive)',
  'accounting:config:read': 'Consulter le plan comptable et les catégories',
  'accounting:config:write': 'Modifier le plan comptable et les catégories',
  'accounting:cash-receipts:write': 'Encaisser des espèces (reçu signé par le payeur)',
  'accounting:cash-handovers:approve': "Recevoir une remise d'espèces et la comptabiliser",

  'expenses:reports:read': 'Consulter les notes de frais',
  'expenses:reports:write': 'Saisir et modifier une note de frais',
  'expenses:reports:approve': 'Valider, refuser ou annuler une note de frais',

  'shop:products:read': 'Consulter le catalogue',
  'shop:products:write': 'Créer et modifier un produit',
  'shop:categories:write': 'Gérer les catégories de produits',
  'shop:orders:read': 'Consulter les commandes',
  'shop:orders:write': 'Créer et modifier une commande',
  'shop:orders:approve': 'Valider, refuser et livrer une commande',
  'shop:payments:write': 'Encaisser une commande',

  'buvette:items:read': 'Consulter le catalogue de la buvette',
  'buvette:items:write': 'Modifier le catalogue de la buvette',
  'buvette:settings:read': 'Consulter les réglages de la buvette',
  'buvette:settings:write': 'Modifier les réglages de la buvette',
  'buvette:sessions:read': 'Consulter les sessions de caisse',
  'buvette:sessions:write': 'Ouvrir une session de caisse',
  'buvette:sessions:close': 'Clôturer une session de caisse',
  'buvette:sales:write': 'Encaisser et annuler une vente à la buvette',
  'buvette:cards:read': 'Scanner une carte buvette',
  'buvette:cards:write': 'Rembourser le solde et gérer une carte buvette',

  'notifications:messages:read': "Consulter l'historique des notifications",
  'notifications:messages:send': 'Envoyer une notification au club',

  'cms:pages:read': 'Consulter les pages du site',
  'cms:pages:write': 'Créer et modifier une page du site',
  'cms:pages:delete': 'Supprimer une page du site',
  'cms:posts:read': 'Consulter les actualités du site',
  'cms:posts:write': 'Rédiger et publier une actualité',
  'cms:posts:delete': 'Supprimer une actualité',
  'cms:media:read': 'Consulter la médiathèque',
  'cms:media:write': 'Ajouter un média',
  'cms:media:delete': 'Supprimer un média',
  'cms:nav:read': 'Consulter les menus et les redirections',
  'cms:nav:write': 'Modifier les menus et les redirections',
  'schedules:slots:read': 'Consulter les créneaux',
  'schedules:slots:write': 'Modifier les créneaux',
  'schedules:open-play:read': 'Consulter les séances de jeu libre',
  'schedules:open-play:write': 'Créer et modifier les séances de jeu libre',
  'schedules:registrations:read': 'Voir les inscrits à une séance de jeu libre',
  'schedules:indiv:read': 'Consulter les séances individuelles et leurs candidats',
  'schedules:indiv:write': 'Créer, sélectionner et annoncer les séances individuelles',
  'events:events:read': "Consulter l'agenda",
  'events:events:write': 'Créer et modifier un événement',
  'events:events:delete': 'Supprimer un événement',
  'events:registrations:read': "Voir les inscrits à un événement",
  'blackminton:evenings:read': 'Consulter la soirée blackminton : réglages, inscrits et équipes',
  'blackminton:evenings:write': 'Organiser la soirée blackminton : réglages, inscrits, équipes et accueil',
  'blackminton:payments:write': "Encaisser les joueurs en espèces à l'accueil de la soirée blackminton",
  'blackminton:evenings:close': 'Clôturer la soirée blackminton et passer ses recettes en comptabilité',

  'teams:teams:read': 'Consulter les équipes interclubs',
  'teams:teams:write': 'Créer et modifier une équipe, désigner son staff',
  'teams:teams:delete': 'Supprimer une équipe',
  'teams:rankings:read': 'Consulter les classements fédéraux',
  'teams:rankings:write': 'Corriger un classement et fixer la date de référence',
  'teams:rankings:import': 'Importer les classements depuis Poona',
  'teams:lineups:read': 'Consulter les compositions et les valeurs d’équipe',
  'teams:lineups:write': 'Modifier une composition de rencontre',

  'ai:assistant:use': 'Utiliser les aides IA (analyse, suggestions, lecture de chèque)',

  'settings:hub:read': 'Accéder aux réglages',
  'settings:platform:read': 'Consulter la consommation de la plateforme',
  'settings:club:read': 'Consulter la configuration du club',
  'settings:club:write': 'Modifier la configuration du club et ses fonctionnalités',
  'iam:users:read': 'Consulter les accès',
  'iam:users:write': 'Créer un accès et attribuer des rôles',
  'iam:users:delete': 'Supprimer un accès',
  'iam:roles:read': "Consulter les droits accordés par chaque rôle",
  'iam:roles:write': "Modifier les droits accordés par un rôle",
  'iam:sessions:impersonate': "Consulter l'application sous l'identité d'un autre compte",

  'dashboard:overview:read': 'Consulter le tableau de bord',
  'help:docs:read': "Consulter le centre d'aide"
};

/**
 * Regroupement d'affichage, dans l'ordre où les rubriques apparaissent au menu.
 *
 * Un `prefix` vaut un domaine (`shop`) ou une ressource (`schedules:indiv`) : un droit
 * va à la rubrique dont le préfixe est le plus précis. Le jeu libre et les indiv vivent
 * dans le domaine des créneaux, mais ont leur propre rubrique au menu : rangés sous
 * « Créneaux », on ne les trouvait pas pour les accorder à l'entraîneur.
 */
export const PERMISSION_GROUPS: { prefix: string; label: string }[] = [
  { prefix: 'dashboard', label: 'Tableau de bord' },
  { prefix: 'members', label: 'Adhérents' },
  { prefix: 'accounting', label: 'Comptabilité' },
  { prefix: 'expenses', label: 'Notes de frais' },
  { prefix: 'shop', label: 'Boutique' },
  { prefix: 'buvette', label: 'Buvette' },
  { prefix: 'notifications', label: 'Communication' },
  { prefix: 'schedules', label: 'Créneaux' },
  { prefix: 'events', label: 'Agenda' },
  { prefix: 'blackminton', label: 'Soirée blackminton' },
  { prefix: 'schedules:open-play', label: 'Jeu libre' },
  { prefix: 'schedules:registrations', label: 'Jeu libre' },
  { prefix: 'schedules:indiv', label: 'Entraînement' },
  { prefix: 'teams', label: 'Interclubs' },
  { prefix: 'cms', label: 'Site public' },
  { prefix: 'ai', label: 'Assistant IA' },
  { prefix: 'settings', label: 'Réglages' },
  { prefix: 'iam', label: 'Accès et rôles' },
  { prefix: 'help', label: 'Assistance' }
];

export interface PermissionGroup {
  label: string;
  permissions: Permission[];
}

const couvre = (prefix: string, permission: Permission) => permission.startsWith(`${prefix}:`);

/** La rubrique d'un droit : celle dont le préfixe est le plus long. */
function rubriqueDe(permission: Permission): string | undefined {
  return PERMISSION_GROUPS.filter((g) => couvre(g.prefix, permission)).sort((a, b) => b.prefix.length - a.prefix.length)[0]
    ?.label;
}

/** Catalogue regroupé par rubrique, prêt à afficher ; deux préfixes peuvent partager une rubrique. */
export function groupedPermissions(): PermissionGroup[] {
  const labels = [...new Set(PERMISSION_GROUPS.map((g) => g.label))];
  return labels
    .map((label) => ({ label, permissions: ALL_PERMISSIONS.filter((p) => rubriqueDe(p) === label) }))
    .filter((g) => g.permissions.length > 0);
}
