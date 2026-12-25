import { sql } from 'drizzle-orm';
import { check, index, integer, sqliteTable, text, uniqueIndex, type AnySQLiteColumn } from 'drizzle-orm/sqlite-core';

/**
 * Soirée blackminton (RF-BLK-001 à 008).
 *
 * Une soirée est rattachée à un rendez-vous de l'agenda par son seul identifiant :
 * le titre, la date et la publication restent ceux de l'agenda, et le domaine
 * `events` n'est jamais importé ici. Pas de clé étrangère vers `club_events` pour
 * la même raison ; c'est `apps/api` qui compose les deux domaines.
 */

export const FORMULAS = ['free_play', 'tournament', 'both'] as const;
export type Formula = (typeof FORMULAS)[number];

export const LEVELS = ['beginner', 'intermediate', 'confirmed'] as const;
export type Level = (typeof LEVELS)[number];

/** Le vœu d'un groupe pour le tournoi (RF-BLK-005) : jouer seul (`own`) ou accepter d'être complété. */
export const TEAM_WISHES = ['own', 'open'] as const;
export type TeamWish = (typeof TEAM_WISHES)[number];

export const PAYMENT_METHODS = ['cash', 'sumup', 'offered'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

/** Une édition, avec ses propres réglages. */
export const blackmintonEveningsTable = sqliteTable('blackminton_evenings', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  /** Le rendez-vous de l'agenda de catégorie « Soirée blackminton ». */
  eventId: integer('event_id').notNull().unique(),
  freePlayPriceCents: integer('free_play_price_cents').notNull().default(500),
  tournamentPriceCents: integer('tournament_price_cents').notNull().default(500),
  bothPriceCents: integer('both_price_cents').notNull().default(800),
  /** Heures locales « HH:MM » : le jour est celui du rendez-vous. */
  freePlayStartsAt: text('free_play_starts_at').notNull().default('17:30'),
  freePlayEndsAt: text('free_play_ends_at').notNull().default('20:00'),
  tournamentStartsAt: text('tournament_starts_at').notNull().default('20:00'),
  tournamentEndsAt: text('tournament_ends_at').notNull().default('22:30'),
  /**
   * Début des finales de classement : plus aucun match de poule ne commence après. Vide, la
   * fin du tournoi moins 20 minutes. « Lancer les finales maintenant » y pose le moment du clic, daté
   * (« 2027-01-16T21:40 »), pour qu'il vaille même un autre jour.
   */
  finalsAt: text('finals_at'),
  /**
   * Ouverture et clôture des inscriptions en ligne, en date-heure locale
   * (« 2027-01-15T23:59 »). Ouverture vide : les inscriptions ne sont pas ouvertes.
   * Clôture vide : la veille de la soirée à 23h59.
   */
  registrationOpensAt: text('registration_opens_at'),
  registrationClosesAt: text('registration_closes_at'),
  /** Limite des inscriptions sur place, et heure de formation des équipes. */
  onsiteLimitAt: text('onsite_limit_at').notNull().default('19:45'),
  courts: integer('courts').notNull().default(7),
  matchMinutes: integer('match_minutes').notNull().default(12),
  /** Catégorie de recette de la clôture ; vide, la clôture est refusée. */
  revenueCategoryId: integer('revenue_category_id'),
  /** Moyens de paiement de la clôture : espèces et SumUp. Vides, la clôture est refusée dès qu'il y a de quoi y poser. */
  cashPaymentMethodId: integer('cash_payment_method_id'),
  cardPaymentMethodId: integer('card_payment_method_id'),
  /** Adresse de l'organisateur : un joueur déjà payé y écrit pour annuler. Vide, celle de contact du club. */
  contactEmail: text('contact_email'),
  /** Conditions d'inscription et règlement du tournoi, modifiables par l'organisateur. */
  rulesHtml: text('rules_html'),
  /** Clôture de la soirée : plus aucun paiement, la compta a reçu sa synthèse. */
  closedAt: integer('closed_at', { mode: 'timestamp' }),
  /** Effacement des données personnelles (RF-BLK-008). */
  erasedAt: integer('erased_at', { mode: 'timestamp' }),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull()
}, (table) => [
  check('blackminton_evenings_prices_check', sql`${table.freePlayPriceCents} >= 0 AND ${table.tournamentPriceCents} >= 0 AND ${table.bothPriceCents} >= 0`),
  check('blackminton_evenings_courts_check', sql`${table.courts} >= 1 AND ${table.matchMinutes} >= 1`)
]);

/** Une équipe de 3 à 6 joueurs inscrits au tournoi (RF-BLK-003). */
export const blackmintonTeamsTable = sqliteTable('blackminton_teams', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  eveningId: integer('evening_id').notNull().references(() => blackmintonEveningsTable.id),
  name: text('name').notNull(),
  /** Le nom sans casse ni accents : deux équipes d'une soirée ne portent pas le même. */
  nameKey: text('name_key').notNull(),
  /** Fixé à la création, il ne change jamais. */
  code: text('code').notNull().unique(),
  completable: integer('completable', { mode: 'boolean' }).notNull().default(false),
  /**
   * Rôle facultatif ; l'organisateur en désigne un avant le lancement.
   *
   * Sans clé étrangère : les joueurs pointent déjà l'équipe, et une référence dans les
   * deux sens rendrait les deux tables impossibles à purger l'une sans l'autre. Le
   * handler qui retire un joueur efface aussi son capitanat.
   */
  captainPlayerId: integer('captain_player_id'),
  /** Équipe formée par l'organisateur (RF-BLK-005). */
  formedByOrganizer: integer('formed_by_organizer', { mode: 'boolean' }).notNull().default(false),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull()
}, (table) => [
  uniqueIndex('blackminton_teams_name_idx').on(table.eveningId, table.nameKey)
]);

/**
 * Un joueur inscrit (RF-BLK-002). Toute inscription est celle d'un joueur.
 *
 * Un mineur n'a pas de courriel : son inscripteur le gère. L'unicité du courriel par
 * soirée laisse passer les NULL, comme le veut SQLite.
 */
export const blackmintonPlayersTable = sqliteTable('blackminton_players', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  eveningId: integer('evening_id').notNull().references(() => blackmintonEveningsTable.id),
  /** Le joueur qui a saisi l'inscription ; vide quand il s'est inscrit lui-même. */
  registrantId: integer('registrant_id').references((): AnySQLiteColumn => blackmintonPlayersTable.id),
  firstName: text('first_name').notNull(),
  lastName: text('last_name').notNull(),
  /** Courriel en minuscules ; vide pour un mineur. */
  email: text('email'),
  isMinor: integer('is_minor', { mode: 'boolean' }).notNull().default(false),
  formula: text('formula', { enum: FORMULAS }).notNull(),
  /** Obligatoire dès que la formule comprend le tournoi. */
  level: text('level', { enum: LEVELS }),
  teamId: integer('team_id').references(() => blackmintonTeamsTable.id),
  photoConsent: integer('photo_consent', { mode: 'boolean' }).notNull().default(false),
  termsAcceptedAt: integer('terms_accepted_at', { mode: 'timestamp' }),
  /** Porté par qui a ouvert le groupe : le groupe joue seul ou accepte d'être complété. */
  teamWish: text('team_wish', { enum: TEAM_WISHES }).notNull().default('open'),
  /** Inscrit sur place par un organisateur. */
  addedOnSite: integer('added_on_site', { mode: 'boolean' }).notNull().default(false),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull()
}, (table) => [
  uniqueIndex('blackminton_players_email_idx').on(table.eveningId, table.email),
  index('blackminton_players_team_idx').on(table.teamId),
  index('blackminton_players_registrant_idx').on(table.registrantId),
  check('blackminton_players_email_check', sql`${table.isMinor} = 1 OR ${table.email} IS NOT NULL`),
  check('blackminton_players_minor_check', sql`${table.isMinor} = 0 OR (${table.email} IS NULL AND ${table.registrantId} IS NOT NULL)`),
  check('blackminton_players_level_check', sql`${table.formula} = 'free_play' OR ${table.level} IS NOT NULL`),
  check('blackminton_players_team_check', sql`${table.formula} <> 'free_play' OR ${table.teamId} IS NULL`),
  check('blackminton_players_team_wish_check', sql`${table.teamWish} IN ('own', 'open')`)
]);

/**
 * Un encaissement sur place (RF-BLK-004). Un joueur peut en avoir plusieurs : le
 * complément d'un changement de formule est un paiement à part. Un paiement annulé
 * garde sa ligne pour la trace, tant que le joueur reste inscrit.
 */
export const blackmintonPaymentsTable = sqliteTable('blackminton_payments', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  eveningId: integer('evening_id').notNull().references(() => blackmintonEveningsTable.id),
  playerId: integer('player_id').notNull().references(() => blackmintonPlayersTable.id),
  amountCents: integer('amount_cents').notNull(),
  method: text('method', { enum: PAYMENT_METHODS }).notNull(),
  /** La formule payée, figée au moment du paiement. */
  formula: text('formula', { enum: FORMULAS }).notNull(),
  /** Qui a encaissé : courriel de l'organisateur, ou « caisse ». */
  recordedBy: text('recorded_by').notNull(),
  cancelledAt: integer('cancelled_at', { mode: 'timestamp' }),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull()
}, (table) => [
  index('blackminton_payments_player_idx').on(table.playerId),
  index('blackminton_payments_evening_idx').on(table.eveningId),
  check('blackminton_payments_amount_check', sql`${table.amountCents} >= 0 AND (${table.method} <> 'offered' OR ${table.amountCents} = 0)`)
]);

export const CARD_ATTEMPT_STATUSES = ['pending', 'successful', 'failed', 'expired'] as const;
export type CardAttemptStatus = (typeof CARD_ATTEMPT_STATUSES)[number];

/**
 * Un envoi d'un montant vers l'application SumUp depuis l'accueil de la caisse (RF-BLK-004).
 * Les joueurs encaissés et leur dû sont figés à l'envoi (`items`, JSON) : seule la relecture
 * chez SumUp les fait entrer en paiements. `anomaly` : `amount`, SumUp a pris un autre
 * montant ; `late`, l'argent est pris pour un joueur déjà réglé entre-temps, à rembourser.
 */
export const blackmintonCardAttemptsTable = sqliteTable('blackminton_card_attempts', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  eveningId: integer('evening_id').notNull().references(() => blackmintonEveningsTable.id),
  foreignTxId: text('foreign_tx_id').notNull().unique(),
  items: text('items').notNull(),
  amountCents: integer('amount_cents').notNull(),
  status: text('status', { enum: CARD_ATTEMPT_STATUSES }).notNull().default('pending'),
  anomaly: text('anomaly', { enum: ['amount', 'late'] }),
  transactionCode: text('transaction_code'),
  createdBy: text('created_by').notNull(),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
  checkedAt: integer('checked_at', { mode: 'timestamp' })
}, (table) => [
  index('blackminton_card_attempts_evening_idx').on(table.eveningId),
  index('blackminton_card_attempts_status_idx').on(table.status)
]);

/** Le tournoi : poule, inscrits et matchs, ré-exportés depuis `tournament-schema.ts`. */
export * from './tournament-schema';

/** Les passes de l'espace adhérent vers le portail, ré-exportés depuis `pass-schema.ts`. */
export * from './pass-schema';
