import { check, index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';
import { sql } from 'drizzle-orm';
import { blackmintonEveningsTable, blackmintonTeamsTable } from './schema';

/**
 * Le tournoi d'une soirée (RF-BLK-006, RF-BLK-007) : une poule unique, des matchs
 * appariés au fil des résultats, puis des finales de classement.
 *
 * Fichier séparé de `schema.ts` et ré-exporté par lui : le glob de drizzle-kit ne descend
 * qu'au `shared/schema.ts` de chaque domaine.
 */

/** Une poule unique depuis RF-BLK-006 révisée : toutes les équipes sont en A, B n'est plus écrit. */
export const POOLS = ['A', 'B'] as const;
export type Pool = (typeof POOLS)[number];

/** Un tournoi par soirée, créé au lancement. */
export const blackmintonTournamentsTable = sqliteTable('blackminton_tournaments', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  eveningId: integer('evening_id').notNull().unique().references(() => blackmintonEveningsTable.id),
  /** Plus lu : l'ancien nombre de tours. C'est l'heure des finales qui borne les matchs de poule. */
  rounds: integer('rounds').notNull(),
  /** Le numéro du dernier appariement : il s'incrémente à chaque lot de matchs ajouté au planning. */
  currentRound: integer('current_round').notNull().default(1),
  /**
   * Le jeton du dernier appariement. Le passage au suivant le pose sous garde, et les nouveaux
   * matchs n'entrent que s'il est le leur : deux scores saisis au même instant n'apparient pas
   * deux fois les mêmes équipes.
   */
  drawToken: text('draw_token').notNull(),
  launchedBy: text('launched_by').notNull(),
  launchedAt: integer('launched_at', { mode: 'timestamp' }).notNull()
});

/** Une équipe engagée au lancement, dans sa poule. La composition de l'équipe peut changer ensuite. */
export const blackmintonEntriesTable = sqliteTable('blackminton_entries', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  eveningId: integer('evening_id').notNull().references(() => blackmintonEveningsTable.id),
  teamId: integer('team_id').notNull().unique().references(() => blackmintonTeamsTable.id),
  pool: text('pool', { enum: POOLS }).notNull(),
  /** Le rang de force au lancement, 1 = la plus forte : il départage en dernier recours. */
  seed: integer('seed').notNull(),
  /** Retirée : plus tirée, ses matchs restants perdus 21-0. */
  withdrawnAt: integer('withdrawn_at', { mode: 'timestamp' })
}, (table) => [
  index('blackminton_entries_evening_idx').on(table.eveningId)
]);

/** Un match en 21 points : de poule, entre deux équipes d'une même poule, ou finale de classement, la poule A contre la poule B. */
export const blackmintonMatchesTable = sqliteTable('blackminton_matches', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  eveningId: integer('evening_id').notNull().references(() => blackmintonEveningsTable.id),
  /** L'appariement qui l'a créé : avec `position`, l'ordre de la file d'attente des terrains. */
  round: integer('round').notNull(),
  /** L'ordre du match dans son appariement. */
  position: integer('position').notNull(),
  /** Pour une finale : le rang disputé (1 = les deux premiers). */
  finalRank: integer('final_rank'),
  teamAId: integer('team_a_id').notNull().references(() => blackmintonTeamsTable.id),
  teamBId: integer('team_b_id').notNull().references(() => blackmintonTeamsTable.id),
  /** Le terrain où il se joue ; vide tant qu'un terrain ne s'est pas libéré pour lui. */
  court: integer('court'),
  /** Quand le match a reçu son terrain : le chronomètre de la table de marque part de là. */
  courtAt: integer('court_at', { mode: 'timestamp' }),
  scoreA: integer('score_a'),
  scoreB: integer('score_b'),
  /** Score posé par l'outil : équipe retirée. */
  forfeit: integer('forfeit', { mode: 'boolean' }).notNull().default(false),
  scoredBy: text('scored_by'),
  scoredAt: integer('scored_at', { mode: 'timestamp' })
}, (table) => [
  uniqueIndex('blackminton_matches_slot_idx').on(table.eveningId, table.round, table.position),
  check('blackminton_matches_score_check', sql`(${table.scoreA} IS NULL) = (${table.scoreB} IS NULL)`)
]);
