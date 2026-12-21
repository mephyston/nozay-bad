import { and, eq, sql } from 'drizzle-orm';
import { type Db } from '@nba/db';
import { blackmintonPlayersTable, blackmintonTeamsTable } from '../shared/schema';
import { TEAM_MAX } from '../shared/teams';
import type { PlayerRow } from '../shared/player-view';

const players = blackmintonPlayersTable;
const teams = blackmintonTeamsTable;

export class PlacePlayerRepository {
  /**
   * Déplace un seul joueur, d'un lot : il entre dans l'équipe visée s'il y reste de la place
   * (ou en sort, `null`), puis son ancienne équipe perd son capitanat s'il l'avait et se dissout
   * si plus aucun adulte n'y reste. Tout est gardé : si l'équipe s'est remplie entre-temps, rien
   * ne bouge. Rend `false` dans ce cas.
   */
  async move(db: Db, player: PlayerRow, teamId: number | null, now: Date): Promise<boolean> {
    const oldTeam = player.teamId;
    const statements: unknown[] = [
      db.update(players).set({ teamId, updatedAt: now })
        .where(and(
          eq(players.id, player.id),
          teamId === null ? sql`1 = 1` : sql`(SELECT COUNT(*) FROM blackminton_players WHERE team_id = ${teamId}) < ${TEAM_MAX}`
        ))
        .returning({ id: players.id })
    ];
    if (oldTeam !== null) {
      const parti = sql`NOT EXISTS (SELECT 1 FROM blackminton_players WHERE id = ${player.id} AND team_id = ${oldTeam})`;
      const adultsLeft = sql`(SELECT COUNT(*) FROM blackminton_players WHERE team_id = ${oldTeam} AND is_minor = 0)`;
      // Une équipe engagée au tournoi n'est jamais dissoute : ses matchs la nomment (RF-BLK-006).
      const notEntered = sql`NOT EXISTS (SELECT 1 FROM blackminton_entries WHERE team_id = ${oldTeam})`;
      statements.push(
        db.update(teams).set({ captainPlayerId: null }).where(and(eq(teams.id, oldTeam), eq(teams.captainPlayerId, player.id), parti)),
        db.update(players).set({ teamId: null, updatedAt: now }).where(and(eq(players.teamId, oldTeam), sql`${adultsLeft} = 0`, notEntered)),
        db.delete(teams).where(and(eq(teams.id, oldTeam), sql`${adultsLeft} = 0`, notEntered))
      );
    }
    const results = (await db.batch(statements as unknown as Parameters<Db['batch']>[0])) as unknown as unknown[][];
    return results[0].length === 1;
  }
}
