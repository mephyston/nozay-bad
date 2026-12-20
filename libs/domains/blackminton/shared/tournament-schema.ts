import { check, index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';
import { sql } from 'drizzle-orm';
import { blackmintonEveningsTable, blackmintonTeamsTable } from './schema';

/**
 * Le tournoi d'une soirée (RF-BLK-006, RF-BLK-007) : deux poules qui s'affrontent, des tours
 * tirés au fil des résultats, puis des finales de classement.
 *
 * Fichier séparé de `schema.ts` et ré-exporté par lui : le glob de drizzle-kit ne descend
 * qu'au `shared/schema.ts` de chaque domaine.
 */

export const POOLS = ['A', 'B'] as const;
export type Pool = (typeof POOLS)[number];

/** Un tournoi par soirée, créé au lancement. */
export const blackmintonTournamentsTable = sqliteTable('blackminton_tournaments', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  eveningId: integer('evening_id').notNull().unique().references(() => blackmintonEveningsTable.id),
  /** Le nombre de tours avant les finales ; l'organisateur le change jusqu'au tirage du dernier. */
  rounds: integer('rounds').notNull(),
  /** Le dernier tour tiré ; `rounds + 1` = les finales. */
  currentRound: integer('current_round').notNull().default(1),
  /**
   * Le jeton du dernier tirage. Le passage d'un tour au suivant le pose sous garde, et les
   * matchs du tour n'entrent que s'il est le leur : deux derniers scores saisis au même
   * instant ne tirent pas deux fois le même tour.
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

/** Un match en 21 points, d'un tour ou d'une finale de classement. L'équipe A est celle de la poule A. */
export const blackmintonMatchesTable = sqliteTable('blackminton_matches', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  eveningId: integer('evening_id').notNull().references(() => blackmintonEveningsTable.id),
  round: integer('round').notNull(),
  /** L'ordre du match dans son tour : les premiers prennent les terrains. */
  position: integer('position').notNull(),
  /** Pour une finale : le rang disputé (1 = les deux premiers). */
  finalRank: integer('final_rank'),
  teamAId: integer('team_a_id').notNull().references(() => blackmintonTeamsTable.id),
  teamBId: integer('team_b_id').notNull().references(() => blackmintonTeamsTable.id),
  /** Le terrain où il se joue ; vide tant qu'un terrain ne s'est pas libéré pour lui. */
  court: integer('court'),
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
