/**
 * Catalogue des fonctionnalités qu'un club peut allumer ou éteindre.
 *
 * Jusqu'ici, ce qu'un club utilisait ou non se décidait dans les `wrangler.json`
 * (`OPEN_PLAY_ENABLED`, `INDIV_ENABLED`, `PUSH_*_ENABLED`) : un réglage de déploiement,
 * le même pour tous, invisible du bureau. Un club qui n'a pas de boutique, pas d'équipes
 * d'interclubs ou qui tient sa comptabilité ailleurs se retrouvait avec des rubriques
 * vides dans son menu et des cartes sans objet dans l'espace adhérent.
 *
 * Ce catalogue est la liste fermée de ce qui se règle. Le choix du club vit en base
 * (`club_features`, une ligne par clé) ; ce fichier ne porte que la nomenclature, les
 * libellés et le regroupement, comme `permissions.ts` le fait pour les droits. Le menu
 * d'administration, les pages de l'espace adhérent, les routes de l'API et les envois
 * programmés lisent tous **la même clé** : éteindre « boutique » fait disparaître la
 * rubrique, rend ses pages introuvables et refuse ses routes, sans redéploiement.
 *
 * Distinct des **drapeaux de livraison** (`*_ENABLED` dans les `wrangler.json`), qui
 * gardent une fonctionnalité inachevée hors de la production : ceux-là relèvent du
 * dépôt, ceux-ci du club. Une fonctionnalité visible est celle que le dépôt a livrée
 * **et** que le club a gardée.
 */

export const FEATURES = [
  // — Adhérents —
  'attestations',
  'member_directory',
  'birthdays',
  // — Comptabilité —
  'accounting',
  'invoices',
  'checks',
  'expenses',
  'fee_breakdown',
  'cash_receipts',
  // — Boutique —
  'shop',
  'buvette',
  // — Communication —
  'push',
  'schedules',
  'events',
  'calendar_feed',
  // — Activités —
  'open_play',
  'indiv',
  'teams',
  'blackminton',
  // — Site public —
  'website',
  // — Envois programmés —
  'reminder_unpaid',
  'reminder_rankings',
  'reminder_lineups',
  'reminder_shuttles',
  'reminder_fixture_dates',
  'reminder_open_play',
  'reminder_open_play_board'
] as const;

export type Feature = (typeof FEATURES)[number];

export function isFeature(value: unknown): value is Feature {
  return typeof value === 'string' && (FEATURES as readonly string[]).includes(value);
}

export const FEATURE_GROUPS = [
  'Adhérents',
  'Comptabilité',
  'Boutique',
  'Communication',
  'Activités',
  'Site public',
  'Envois programmés'
] as const;

export type FeatureGroup = (typeof FEATURE_GROUPS)[number];

export interface FeatureInfo {
  label: string;
  /** Ce que le club perd en l'éteignant, dit du point de vue du bureau. */
  description: string;
  group: FeatureGroup;
}

export const FEATURE_CATALOG: Record<Feature, FeatureInfo> = {
  attestations: {
    label: 'Attestations CSE',
    description: "Attestation de paiement de la cotisation, téléchargeable par l'adhérent et générée par le secrétariat.",
    group: 'Adhérents'
  },
  member_directory: {
    label: 'Annuaire des adhérents',
    description: "Fiche de chaque adhérent consultable par les autres adhérents connectés. Éteint, chacun ne voit que son foyer.",
    group: 'Adhérents'
  },
  birthdays: {
    label: 'Anniversaires',
    description: "Anniversaires du jour sur l'accueil de l'espace adhérent, et annonce au club chaque matin si les notifications sont actives.",
    group: 'Adhérents'
  },
  accounting: {
    label: 'Comptabilité',
    description:
      "Grand livre, rapports financiers, rapprochement bancaire, remises de chèques et exercices. Éteint, la rubrique disparaît du menu. " +
      'Suppose au moins un compte bancaire actif (réglages › Comptabilité) : sans compte, elle reste fermée. Les factures et les notes de frais, eux, se passent de compte.',
    group: 'Comptabilité'
  },
  invoices: {
    label: 'Factures',
    description: 'Factures émises par le club (sponsors, locations, prestations).',
    group: 'Comptabilité'
  },
  checks: {
    label: 'Remises de chèques',
    description: 'Lecture des chèques en photo, bordereaux de remise et suivi de leur encaissement.',
    group: 'Comptabilité'
  },
  expenses: {
    label: 'Notes de frais',
    description: "Notes de frais déposées par les adhérents autorisés et validées par la trésorerie.",
    group: 'Comptabilité'
  },
  cash_receipts: {
    label: 'Encaissement d’espèces',
    description:
      "Reçus d'espèces signés sur place par le payeur (QR code dans l'espace adhérent, code par courriel ou signature au doigt), " +
      "espèces en circulation par personne et remise au trésorier. Éteint, l'écran « Espèces » de l'admin et « Scanner un reçu » de l'espace adhérent disparaissent.",
    group: 'Comptabilité'
  },
  fee_breakdown: {
    label: 'Où va ma cotisation',
    description:
      "Sur la page « Ma cotisation » de l'espace adhérent : ce que coûte un adhérent par rubrique (encadrement, licences, volants…) " +
      "et ce que financent, à côté des cotisations, les stages, la buvette et les tournois. Le tableau de bord le montre au bureau dans tous les cas. " +
      'Éteint à son arrivée : à allumer une fois les rubriques rangées (réglages › Catégories et classes).',
    group: 'Comptabilité'
  },
  shop: {
    label: 'Boutique',
    description: "Catalogue (volants, textile, cordages) et commandes des adhérents.",
    group: 'Boutique'
  },
  push: {
    label: 'Notifications',
    description: "Notifications envoyées sur le téléphone des adhérents, et les envois automatiques qui en dépendent.",
    group: 'Communication'
  },
  schedules: {
    label: 'Créneaux',
    description: "Grille hebdomadaire des créneaux d'entraînement et de jeu, affichée sur le site et dans l'espace adhérent.",
    group: 'Communication'
  },
  events: {
    label: 'Agenda',
    description: "Événements du club (tournois, stages, assemblée) avec inscriptions.",
    group: 'Communication'
  },
  buvette: {
    label: 'Buvette',
    description: "Caisse des bénévoles et carte prépayée des clients. Éteint, les deux applications répondent introuvable. Les soldes restent dus aux clients.",
    group: 'Boutique'
  },
  calendar_feed: {
    label: 'Agenda personnel',
    description: "Bouton d'ajout d'un rendez-vous et abonnement au calendrier de l'adhérent (Google, Apple, Outlook).",
    group: 'Communication'
  },
  open_play: {
    label: 'Jeu libre',
    description: 'Séances de jeu libre : inscriptions des adhérents, invités et bénévoles.',
    group: 'Activités'
  },
  indiv: {
    label: 'Séances individuelles',
    description: "Soirées d'indiv ouvertes aux compétiteurs, candidatures et choix de l'entraîneur.",
    group: 'Activités'
  },
  teams: {
    label: 'Interclubs',
    description: 'Équipes engagées, classements, compositions et contrôle des journées.',
    group: 'Activités'
  },
  blackminton: {
    label: 'Soirée blackminton',
    description:
      "Soirée annuelle en lumière noire, ouverte aux externes : inscriptions sur son propre portail, équipes, accueil et paiement sur place, tournoi. " +
      "Se crée depuis l'agenda, avec la catégorie « Soirée blackminton ».",
    group: 'Activités'
  },
  website: {
    label: 'Site public',
    description: 'Le site internet du club : pages, actualités, médiathèque, menus. Éteint, le site ne répond plus.',
    group: 'Site public'
  },
  reminder_unpaid: {
    label: 'Rappel de cotisation',
    description: 'Le lundi, aux foyers dont la cotisation reste due, et aux commandes boutique à régler.',
    group: 'Envois programmés'
  },
  reminder_rankings: {
    label: 'Rappel des classements',
    description: "Avant une journée d'interclubs régional, aux fonctions du club : mettre à jour les classements.",
    group: 'Envois programmés'
  },
  reminder_lineups: {
    label: 'Rappel des compositions',
    description: "De la veille d'une journée jusqu'à la rencontre, aux capitaines dont la composition n'est pas validée.",
    group: 'Envois programmés'
  },
  reminder_shuttles: {
    label: 'Rappel des volants',
    description: "Le jeudi à 19 h 30, au début de l'entraînement, au capitaine et au vice-capitaine d'une équipe de vétérans qui joue le week-end : récupérer les boîtes de volants pour la journée.",
    group: 'Envois programmés'
  },
  reminder_fixture_dates: {
    label: 'Relance des dates de rencontre',
    description: "Chaque matin, au capitaine et au vice-capitaine d'une équipe dont la rencontre de la semaine suivante n'a pas encore de date : une seule fois par rencontre.",
    group: 'Envois programmés'
  },
  reminder_open_play: {
    label: 'Rappel des bénévoles',
    description: 'Chaque matin, aux bénévoles désignés, les séances de jeu libre des sept prochains jours sans personne pour ouvrir.',
    group: 'Envois programmés'
  },
  reminder_open_play_board: {
    label: 'Alerte au bureau : séance sans bénévole',
    description: 'Chaque matin, aux fonctions du club, les séances de jeu libre du lendemain que personne ne s’est engagé à ouvrir, seuil atteint ou non.',
    group: 'Envois programmés'
  }
};

/**
 * Ce qu'une fonctionnalité suppose d'une autre.
 *
 * Un rappel de cotisation sans notifications ne part nulle part ; des factures sans
 * comptabilité n'ont pas de grand livre où s'écrire. Le calcul de `enabledFeatures`
 * éteint ce dont le préalable est éteint, pour que l'écran n'ait pas à le redire.
 */
export const FEATURE_PREREQUISITES: Partial<Record<Feature, readonly Feature[]>> = {
  // Les factures ne sont pas listées : elles s'émettent sans grand livre — seul leur
  // règlement en demande un, et c'est l'écriture qui le dira.
  checks: ['accounting'],
  fee_breakdown: ['accounting'],
  cash_receipts: ['accounting'],
  // La soirée est un rendez-vous de l'agenda.
  blackminton: ['events'],
  reminder_unpaid: ['push'],
  reminder_rankings: ['push', 'teams'],
  reminder_lineups: ['push', 'teams'],
  reminder_shuttles: ['push', 'teams'],
  reminder_fixture_dates: ['push', 'teams'],
  reminder_open_play: ['push', 'open_play'],
  reminder_open_play_board: ['push', 'open_play']
};

export type FeatureState = Record<Feature, boolean>;

/**
 * L'état effectif : ce que le club a réglé, moins ce que les préalables éteignent.
 *
 * Les clés absentes de `stored` sont **allumées** : une fonctionnalité ajoutée au
 * catalogue après la création du club ne disparaît pas des menus faute d'une ligne
 * en base — on ne dit pas à un club qu'il a perdu quelque chose qu'il n'a jamais
 * éteint.
 */
export interface FeatureContext {
  /**
   * Le club a-t-il au moins un compte bancaire actif ? Sans lui, la comptabilité reste
   * fermée quel que soit le réglage : rien à rapprocher, rien à remettre, rien à clôturer.
   * Absent, on ne ferme rien — c'est l'état des tests et des appelants sans base.
   */
  hasBankAccount?: boolean;
}

export function effectiveFeatures(stored: Partial<Record<Feature, boolean>>, context: FeatureContext = {}): FeatureState {
  const state = Object.fromEntries(FEATURES.map((f) => [f, stored[f] ?? true])) as FeatureState;
  if (context.hasBankAccount === false) state.accounting = false;
  for (const feature of FEATURES) {
    const required = FEATURE_PREREQUISITES[feature] ?? [];
    if (required.some((r) => !state[r])) state[feature] = false;
  }
  return state;
}

export const ALL_FEATURES_ON: FeatureState = effectiveFeatures({});
