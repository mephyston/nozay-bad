import { and, eq, isNull, or, sql } from 'drizzle-orm';
import { type Db } from '@nba/db';
import { blackmintonPlayersTable, blackmintonTeamsTable } from './schema';
import type { PlayerRow } from './player-view';
import { TEAM_MAX } from './teams';

export type TeamRow = typeof blackmintonTeamsTable.$inferSelect;

/** Lectures et écritures d'équipe partagées par les tranches du portail. */
export class TeamRepository {
  async findById(db: Db, id: number): Promise<TeamRow | undefined> {
    const [row] = await db.select().from(blackmintonTeamsTable).where(eq(blackmintonTeamsTable.id, id)).limit(1);
    return row;
  }

  async findByCode(db: Db, eveningId: number, code: string): Promise<TeamRow | undefined> {
    const [row] = await db
      .select()
      .from(blackmintonTeamsTable)
      .where(and(eq(blackmintonTeamsTable.eveningId, eveningId), eq(blackmintonTeamsTable.code, code)))
      .limit(1);
    return row;
  }

  async findPlayer(db: Db, id: number): Promise<PlayerRow | undefined> {
    const [row] = await db.select().from(blackmintonPlayersTable).where(eq(blackmintonPlayersTable.id, id)).limit(1);
    return row;
  }

  async findPlayerByEmail(db: Db, eveningId: number, email: string): Promise<PlayerRow | undefined> {
    const [row] = await db
      .select()
      .from(blackmintonPlayersTable)
      .where(and(eq(blackmintonPlayersTable.eveningId, eveningId), eq(blackmintonPlayersTable.email, email)))
      .limit(1);
    return row;
  }

  async members(db: Db, teamId: number): Promise<PlayerRow[]> {
    return db.select().from(blackmintonPlayersTable).where(eq(blackmintonPlayersTable.teamId, teamId)).orderBy(blackmintonPlayersTable.id);
  }

  /** Les noms déjà pris dans la soirée, comparés par leur clé : de quoi tirer un nom libre. */
  async nameKeys(db: Db, eveningId: number): Promise<Set<string>> {
    const rows = await db.select({ key: blackmintonTeamsTable.nameKey }).from(blackmintonTeamsTable).where(eq(blackmintonTeamsTable.eveningId, eveningId));
    return new Set(rows.map((r) => r.key));
  }

  async nameTaken(db: Db, eveningId: number, nameKey: string, exceptTeamId?: number): Promise<boolean> {
    const [row] = await db
      .select({ id: blackmintonTeamsTable.id })
      .from(blackmintonTeamsTable)
      .where(and(eq(blackmintonTeamsTable.eveningId, eveningId), eq(blackmintonTeamsTable.nameKey, nameKey)))
      .limit(1);
    return !!row && row.id !== exceptTeamId;
  }

  /**
   * Faire entrer un joueur sans équipe, d'une seule instruction gardée : l'équipe compte
   * moins de 6 joueurs et le joueur n'a pas d'équipe. Deux entrées simultanées dans une
   * équipe à 5 n'en font passer qu'une. Rend `false` si la garde a refusé.
   */
  async join(db: Db, playerId: number, teamId: number, now: Date): Promise<boolean> {
    const rows = await db
      .update(blackmintonPlayersTable)
      .set({ teamId, updatedAt: now })
      .where(
        and(
          eq(blackmintonPlayersTable.id, playerId),
          isNull(blackmintonPlayersTable.teamId),
          sql`(SELECT COUNT(*) FROM blackminton_players WHERE team_id = ${teamId}) < ${TEAM_MAX}`
        )
      )
      .returning({ id: blackmintonPlayersTable.id });
    return rows.length === 1;
  }

  /**
   * Les instructions de la sortie d'un joueur, à passer dans le lot de l'opération qui la
   * provoque (RF-BLK-003) : ses mineurs sortent avec lui, il perd le capitanat s'il l'avait,
   * et une équipe restée sans adulte est dissoute, ses joueurs remis en recherche d'équipe.
   */
  leaveStatements(db: Db, player: PlayerRow, now: Date) {
    const teamId = player.teamId;
    if (!teamId) return [];
    const adultsLeft = sql`(SELECT COUNT(*) FROM blackminton_players WHERE team_id = ${teamId} AND is_minor = 0)`;
    // Une équipe engagée au tournoi n'est jamais dissoute : ses matchs la nomment (RF-BLK-006).
    const notEntered = sql`NOT EXISTS (SELECT 1 FROM blackminton_entries WHERE team_id = ${teamId})`;
    const players = blackmintonPlayersTable;
    return [
      db
        .update(players)
        .set({ teamId: null, updatedAt: now })
        .where(and(eq(players.teamId, teamId), or(eq(players.id, player.id), and(eq(players.registrantId, player.id), eq(players.isMinor, true))))),
      db
        .update(blackmintonTeamsTable)
        .set({ captainPlayerId: null })
        .where(and(eq(blackmintonTeamsTable.id, teamId), eq(blackmintonTeamsTable.captainPlayerId, player.id))),
      db.update(players).set({ teamId: null, updatedAt: now }).where(and(eq(players.teamId, teamId), sql`${adultsLeft} = 0`, notEntered)),
      db.delete(blackmintonTeamsTable).where(and(eq(blackmintonTeamsTable.id, teamId), sql`${adultsLeft} = 0`, notEntered))
    ] as const;
  }

  async leave(db: Db, player: PlayerRow, now: Date): Promise<void> {
    const statements = this.leaveStatements(db, player, now);
    if (statements.length > 0) await db.batch(statements as unknown as Parameters<Db['batch']>[0]);
  }
}
