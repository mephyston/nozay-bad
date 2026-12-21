import { and, eq, inArray, isNull, sql } from 'drizzle-orm';
import { type Db } from '@nba/db';
import { blackmintonPlayersTable, blackmintonTeamsTable } from '../shared/schema';
import { TeamRepository } from '../shared/team.repository';
import type { Completion, NewTeam } from './dto';

const players = blackmintonPlayersTable;
const teams = blackmintonTeamsTable;

export class ApplyFormationRepository {
  /**
   * D'un seul lot : les joueurs entrent dans les équipes existantes, les équipes nouvelles se
   * créent et reçoivent les leurs. Chaque placement est gardé : un joueur placé entre-temps
   * par un autre écran reste où il est. Une équipe nouvelle restée vide est retirée ; une équipe
   * sans capitaine reçoit celui que le handler a désigné, s'il y est bien entré.
   * Rend le nombre de joueurs placés.
   */
  async apply(db: Db, eveningId: number, completions: Completion[], created: NewTeam[], now: Date): Promise<number> {
    const place = (ids: number[], teamId: number | ReturnType<typeof sql>) =>
      db.update(players).set({ teamId: teamId as number, updatedAt: now })
        .where(and(eq(players.eveningId, eveningId), inArray(players.id, ids), isNull(players.teamId)))
        .returning({ id: players.id });
    const captain = new TeamRepository();
    const byCode = (code: string) => sql`(SELECT id FROM blackminton_teams WHERE code = ${code})`;
    const statements: unknown[] = [
      ...completions.flatMap((c) => [place(c.playerIds, c.teamId), ...(c.captainId ? [captain.fillCaptain(db, c.teamId, c.captainId)] : [])]),
      ...created.flatMap((t) => [
        db.insert(teams).values({ eveningId, name: t.name, nameKey: t.nameKey, code: t.code, completable: t.completable, formedByOrganizer: true, createdAt: now }),
        place(t.playerIds, byCode(t.code)),
        ...(t.captainId ? [captain.fillCaptain(db, byCode(t.code), t.captainId)] : [])
      ]),
      ...created.map((t) => db.delete(teams).where(and(eq(teams.code, t.code), sql`NOT EXISTS (SELECT 1 FROM blackminton_players WHERE team_id = ${teams.id})`)))
    ];
    if (statements.length === 0) return 0;
    const results = (await db.batch(statements as unknown as Parameters<Db['batch']>[0])) as unknown as unknown[];
    return results.filter(Array.isArray).reduce((n: number, rows) => n + (rows as unknown[]).length, 0);
  }
}
