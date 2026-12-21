import { and, eq, inArray, notInArray, sql, type SQL } from 'drizzle-orm';
import { type Db } from '@nba/db';
import { blackmintonPlayersTable, blackmintonTeamsTable } from '../shared/schema';
import { TEAM_MAX } from '../shared/teams';
import type { NewTeamDraft } from './dto';

const players = blackmintonPlayersTable;
const teams = blackmintonTeamsTable;

export class MovePlayersRepository {
  /**
   * D'un seul lot : l'équipe nouvelle se crée s'il le faut, tous les joueurs entrent, ou aucun
   * (place, tournoi pas lancé), puis chaque ancienne équipe perd son capitaine s'il est parti
   * et se dissout s'il n'y reste plus d'adulte. Une équipe nouvelle restée vide est retirée.
   * Rend le nombre de joueurs déplacés.
   */
  async move(db: Db, eveningId: number, ids: number[], target: number | null | NewTeamDraft, oldTeams: number[], now: Date): Promise<number> {
    const created = target !== null && typeof target === 'object' ? target : null;
    const teamId: number | SQL | null = created ? sql`(SELECT id FROM blackminton_teams WHERE code = ${created.code})` : (target as number | null);
    const idList = sql.join(ids.map((id) => sql`${id}`), sql`, `);
    const notLaunched = sql`NOT EXISTS (SELECT 1 FROM blackminton_tournaments WHERE evening_id = ${eveningId})`;
    const room = teamId === null ? sql`1 = 1` : sql`(SELECT COUNT(*) FROM blackminton_players WHERE team_id = ${teamId} AND id NOT IN (${idList})) + ${ids.length} <= ${TEAM_MAX}`;

    const statements: unknown[] = [];
    if (created) {
      statements.push(db.insert(teams).values({ eveningId, name: created.name, nameKey: created.nameKey, code: created.code, completable: true, formedByOrganizer: true, createdAt: now }));
    }
    statements.push(
      db.update(players).set({ teamId: teamId as number | null, updatedAt: now })
        // Tous les joueurs sont encore là, ou personne ne bouge : jamais un groupe à moitié.
        .where(and(eq(players.eveningId, eveningId), inArray(players.id, ids), notLaunched, room,
          sql`(SELECT COUNT(*) FROM blackminton_players WHERE evening_id = ${eveningId} AND id IN (${idList})) = ${ids.length}`))
        .returning({ id: players.id })
    );
    for (const old of oldTeams) {
      const adultsLeft = sql`(SELECT COUNT(*) FROM blackminton_players WHERE team_id = ${old} AND is_minor = 0)`;
      // Une équipe engagée au tournoi n'est jamais dissoute : ses matchs la nomment (RF-BLK-006).
      const notEntered = sql`NOT EXISTS (SELECT 1 FROM blackminton_entries WHERE team_id = ${old})`;
      statements.push(
        db.update(teams).set({ captainPlayerId: null })
          .where(and(eq(teams.id, old), sql`${teams.captainPlayerId} IN (${idList})`, sql`NOT EXISTS (SELECT 1 FROM blackminton_players WHERE id = ${teams.captainPlayerId} AND team_id = ${old})`)),
        db.update(players).set({ teamId: null, updatedAt: now }).where(and(eq(players.teamId, old), notInArray(players.id, ids), sql`${adultsLeft} = 0`, notEntered)),
        db.delete(teams).where(and(eq(teams.id, old), sql`${adultsLeft} = 0`, notEntered))
      );
    }
    if (created) {
      statements.push(db.delete(teams).where(and(eq(teams.code, created.code), sql`NOT EXISTS (SELECT 1 FROM blackminton_players WHERE team_id = ${teams.id})`)));
    }
    const results = (await db.batch(statements as unknown as Parameters<Db['batch']>[0])) as unknown as unknown[][];
    return results[created ? 1 : 0].length;
  }

  async teamIdByCode(db: Db, code: string): Promise<number | null> {
    const [row] = await db.select({ id: teams.id }).from(teams).where(eq(teams.code, code)).limit(1);
    return row?.id ?? null;
  }
}
