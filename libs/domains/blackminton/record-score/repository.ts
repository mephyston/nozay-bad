import { and, eq, sql } from 'drizzle-orm';
import { type Db } from '@nba/db';
import { blackmintonMatchesTable } from '../shared/tournament-schema';
import { TournamentRepository } from '../shared/tournament.repository';

const matches = blackmintonMatchesTable;

export class RecordScoreRepository {
  /**
   * Le score. À la première saisie, le terrain libéré passe au match qui attend depuis le plus
   * longtemps — une finale seulement, passé l'heure du dernier match de poule (`poolOpen` faux).
   * Rend `false` si un forfait est passé entre-temps.
   */
  async score(db: Db, eveningId: number, match: { id: number; court: number | null; scoreA: number | null }, scoreA: number, scoreB: number, by: string, now: Date, poolOpen: boolean) {
    const statements: unknown[] = [];
    // Le terrain passe d'abord, tant que ce match est encore sans score : de deux saisies
    // simultanées, seule la première le donne.
    if (match.court !== null) {
      const stillOpen = sql`EXISTS (SELECT 1 FROM blackminton_matches WHERE id = ${match.id} AND score_a IS NULL)`;
      statements.push(new TournamentRepository().passCourt(db, eveningId, match.court, poolOpen, stillOpen));
    }
    // Un forfait posé entre-temps (équipe retirée) n'est jamais écrasé.
    statements.push(
      db.update(matches).set({ scoreA, scoreB, scoredBy: by, scoredAt: now })
        .where(and(eq(matches.id, match.id), eq(matches.forfeit, false)))
        .returning({ id: matches.id })
    );
    const results = (await db.batch(statements as unknown as Parameters<Db['batch']>[0])) as unknown as unknown[][];
    return results[results.length - 1].length === 1;
  }
}
