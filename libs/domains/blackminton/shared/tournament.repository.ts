import { and, asc, eq, sql, type SQL } from 'drizzle-orm';
import { type Db } from '@nba/db';
import { blackmintonTeamsTable } from './schema';
import { blackmintonEntriesTable, blackmintonMatchesTable, blackmintonTournamentsTable } from './tournament-schema';
import type { Pairing } from './tournament-draw';

const tournaments = blackmintonTournamentsTable;
const entries = blackmintonEntriesTable;
const matches = blackmintonMatchesTable;

export type TournamentRow = typeof tournaments.$inferSelect;
export type MatchRow = typeof matches.$inferSelect;
export type EntryRow = typeof entries.$inferSelect & { name: string };

/** Lectures et tirages du tournoi, partagés par le lancement, la saisie et le retrait. */
export class TournamentRepository {
  async find(db: Db, eveningId: number): Promise<TournamentRow | undefined> {
    return db.select().from(tournaments).where(eq(tournaments.eveningId, eveningId)).get();
  }

  async entries(db: Db, eveningId: number): Promise<EntryRow[]> {
    const rows = await db
      .select({ entry: entries, name: blackmintonTeamsTable.name })
      .from(entries)
      .innerJoin(blackmintonTeamsTable, eq(blackmintonTeamsTable.id, entries.teamId))
      .where(eq(entries.eveningId, eveningId))
      .all();
    return rows.map((r) => ({ ...r.entry, name: r.name }));
  }

  async matches(db: Db, eveningId: number): Promise<MatchRow[]> {
    return db.select().from(matches).where(eq(matches.eveningId, eveningId)).orderBy(asc(matches.round), asc(matches.position)).all();
  }

  async match(db: Db, matchId: number): Promise<MatchRow | undefined> {
    return db.select().from(matches).where(eq(matches.id, matchId)).get();
  }

  /**
   * Le passage de l'appariement `from` au suivant `to`, à mettre en tête d'un lot : il ne prend
   * que si le tournoi en est encore à `from`, et pose le jeton dont les nouveaux matchs dépendent.
   * Deux scores saisis au même instant n'apparient pas deux fois les mêmes équipes.
   */
  advance(db: Db, eveningId: number, from: number, to: number, token: string) {
    return db.update(tournaments).set({ currentRound: to, drawToken: token })
      .where(and(eq(tournaments.eveningId, eveningId), eq(tournaments.currentRound, from)))
      .returning({ id: tournaments.id });
  }

  /**
   * Les matchs d'un appariement, chacun gardé par son jeton : un appariement concurrent qui a
   * perdu la course n'insère rien. Les premiers prennent les terrains libres (`freeCourts`), les
   * autres attendent qu'un terrain se libère. Un match contre une équipe retirée (une finale) est
   * perdu 21-0 d'office et n'occupe aucun terrain.
   */
  insertMatches(db: Db, eveningId: number, round: number, token: string, pairs: Pairing[], freeCourts: number[], withdrawn: Set<number>) {
    const terrains = [...freeCourts];
    return pairs.map((p, i) => {
      const forfeit = withdrawn.has(p.teamAId) || withdrawn.has(p.teamBId);
      const [scoreA, scoreB] = !forfeit ? [null, null] : withdrawn.has(p.teamAId) ? [0, 21] : [21, 0];
      const onCourt = !forfeit ? (terrains.shift() ?? null) : null;
      const v = <T>(value: T, column: string) => sql<T>`${value}`.as(column);
      return db.insert(matches).select(
        db
          .select({
            // Toutes les colonnes, dans l'ordre de la table : l'identifiant laissé à SQLite.
            id: sql<number>`NULL`.as('id'),
            eveningId: tournaments.eveningId,
            round: v(round, 'round'),
            position: v(i + 1, 'position'),
            finalRank: v(p.finalRank, 'final_rank'),
            teamAId: v(p.teamAId, 'team_a_id'),
            teamBId: v(p.teamBId, 'team_b_id'),
            court: v(onCourt, 'court'),
            // Drizzle nomme les colonnes de l'INSERT dans l'ordre du schéma : c'est lui qui compte, pas celui de la table.
            courtAt: (onCourt === null ? sql<null>`NULL` : sql<number>`unixepoch()`).as('court_at'),
            scoreA: v(scoreA, 'score_a'),
            scoreB: v(scoreB, 'score_b'),
            forfeit: v(forfeit ? 1 : 0, 'forfeit'),
            scoredBy: v(forfeit ? 'forfait' : null, 'scored_by'),
            scoredAt: sql<null>`NULL`.as('scored_at')
          })
          .from(tournaments)
          .where(and(eq(tournaments.eveningId, eveningId), eq(tournaments.drawToken, token)))
      );
    });
  }

  /**
   * Le forfait d'une équipe retirée sur un match pas encore joué : 21-0 pour l'adversaire, et le
   * terrain passe au match suivant. Gardé : un score saisi entre-temps reste.
   */
  forfeit(db: Db, match: MatchRow, withdrawnTeamId: number, poolOpen: boolean) {
    const lost = match.teamAId === withdrawnTeamId;
    const pending = sql`EXISTS (SELECT 1 FROM blackminton_matches WHERE id = ${match.id} AND score_a IS NULL)`;
    return [
      ...(match.court !== null ? [this.passCourt(db, match.eveningId, match.court, poolOpen, pending)] : []),
      db.update(matches).set({ scoreA: lost ? 0 : 21, scoreB: lost ? 21 : 0, forfeit: true, scoredBy: 'forfait' })
        .where(and(eq(matches.id, match.id), sql`${matches.scoreA} IS NULL`))
    ];
  }

  /**
   * Le terrain libéré passe au match qui attend depuis le plus longtemps : le premier apparié.
   * Passé l'heure du dernier match de poule (`poolOpen` faux), seule une finale le prend.
   * `when` : une garde de plus, pour ne le passer que si l'écriture qui le libère a pris.
   */
  passCourt(db: Db, eveningId: number, court: number, poolOpen: boolean, when?: SQL) {
    const finale = poolOpen ? sql`` : sql` AND final_rank IS NOT NULL`;
    return db.update(matches).set({ court, courtAt: sql`unixepoch()` }).where(and(
      sql`${matches.id} = (SELECT id FROM blackminton_matches WHERE evening_id = ${eveningId} AND court IS NULL AND score_a IS NULL${finale} ORDER BY round, position LIMIT 1)`,
      when
    ));
  }

  /** Les matchs de poule qui attendaient un terrain, annulés : l'heure des finales approche, ils ne commenceront pas. */
  cancelWaiting(db: Db, eveningId: number) {
    return db.delete(matches).where(and(eq(matches.eveningId, eveningId), sql`${matches.court} IS NULL AND ${matches.scoreA} IS NULL AND ${matches.finalRank} IS NULL`));
  }
}
