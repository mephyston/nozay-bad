import { and, eq, isNull, or, sql, type SQL } from 'drizzle-orm';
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

  /**
   * Désigne ce capitaine si l'équipe n'en a pas, à condition qu'il en soit encore (RF-BLK-003).
   * `teamId` peut être une sous-requête : l'équipe d'un même lot, créée juste avant.
   */
  fillCaptain(db: Db, teamId: number | SQL, playerId: number) {
    const teams = blackmintonTeamsTable;
    return db
      .update(teams)
      .set({ captainPlayerId: playerId })
      .where(and(sql`${teams.id} = ${teamId}`, isNull(teams.captainPlayerId), sql`EXISTS (SELECT 1 FROM blackminton_players WHERE id = ${playerId} AND team_id = blackminton_teams.id AND is_minor = 0)`));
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
}
