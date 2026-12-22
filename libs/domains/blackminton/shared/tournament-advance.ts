import { type Db } from '@nba/db';
import { finalsSchedule, rankStandings, standingsOf, type Entry, type TournamentTimes } from './tournament';
import { parisNow } from './evening';
import { drawFinals, pairFree, playedKeys } from './tournament-draw';
import { TournamentRepository, type EntryRow, type MatchRow } from './tournament.repository';

export const toEntry = (e: EntryRow): Entry => ({ teamId: e.teamId, pool: e.pool, seed: e.seed, withdrawn: e.withdrawnAt !== null });

/** La soirée telle que le planning la lit : ses terrains, son horaire et son jour. */
export interface TournamentEvening extends TournamentTimes {
  id: number;
  courts: number;
  event: { startsAt: string };
}

/** L'heure, ce jour-là, après laquelle plus aucun match de poule ne commence (« 2027-01-16T21:58 »). */
export const poolDeadline = (e: TournamentEvening) => `${e.event.startsAt.slice(0, 10)}T${finalsSchedule(e).lastPoolStart}`;

/** Les matchs de poule peuvent-ils encore commencer ? */
export const poolOpen = (e: TournamentEvening, now: Date) => parisNow(now) < poolDeadline(e);

/** Ce que l'outil vient d'ajouter au planning : des matchs de poule, ou les finales. */
export interface Scheduled {
  matches: number;
  finals: boolean;
}

/** Les équipes qui ont un match sans score (en cours ou à venir), et le nombre de matchs de poule de chacune. */
export function availabilityOf(matches: MatchRow[]) {
  const busy = new Set(matches.filter((m) => m.scoreA === null).flatMap((m) => [m.teamAId, m.teamBId]));
  const counts = new Map<number, number>();
  for (const m of matches) if (m.finalRank === null) for (const t of [m.teamAId, m.teamBId]) counts.set(t, (counts.get(t) ?? 0) + 1);
  return { busy, counts };
}

/** Les terrains sans match en cours, dans l'ordre. */
export function freeCourtsOf(matches: MatchRow[], courts: number): number[] {
  const pris = new Set(matches.filter((m) => m.scoreA === null && m.court !== null).map((m) => m.court));
  return Array.from({ length: courts }, (_, i) => i + 1).filter((c) => !pris.has(c));
}

/**
 * Fait avancer le planning après un score, un retrait ou un réglage (RF-BLK-006, RF-BLK-007) :
 * les matchs d'une équipe retirée sont perdus 21-0, et les équipes redevenues libres sont
 * appariées. Passé l'heure du dernier match de poule, plus rien n'est apparié, la file des
 * matchs qui attendaient un terrain est annulée, et les finales sont tirées dès que le dernier
 * match de poule a son score. Les nouveaux matchs prennent les terrains libres ; les autres
 * attendent qu'un terrain se libère. Rend ce qui a été ajouté, ou `null` si rien ne bouge.
 */
export async function schedule(db: Db, evening: TournamentEvening, now: Date, essais = 3): Promise<Scheduled | null> {
  const repo = new TournamentRepository();
  const tournament = await repo.find(db, evening.id);
  if (!tournament) return null;
  const [entryRows, matchRows] = await Promise.all([repo.entries(db, evening.id), repo.matches(db, evening.id)]);
  const withdrawn = new Set(entryRows.filter((e) => e.withdrawnAt !== null).map((e) => e.teamId));
  const ouvert = poolOpen(evening, now);

  // Une équipe retirée perd d'office ses matchs pas encore joués.
  const forfeits = matchRows.filter((m) => m.scoreA === null && (withdrawn.has(m.teamAId) || withdrawn.has(m.teamBId)));
  if (forfeits.length > 0) {
    const statements = forfeits.flatMap((m) => repo.forfeit(db, m, withdrawn.has(m.teamAId) ? m.teamAId : m.teamBId, ouvert));
    await db.batch(statements as unknown as Parameters<Db['batch']>[0]);
    return schedule(db, evening, now, essais);
  }
  // Les finales tirées, le planning est complet.
  if (matchRows.some((m) => m.finalRank !== null)) return null;
  // L'heure approche : les matchs de poule qui n'ont pas de terrain ne commenceront pas.
  if (!ouvert && matchRows.some((m) => m.scoreA === null && m.court === null)) {
    await repo.cancelWaiting(db, evening.id);
    return schedule(db, evening, now, essais);
  }

  const standings = standingsOf(entryRows.map(toEntry), matchRows);
  const ranked = rankStandings(standings);
  let pairs = ouvert ? pairFree(ranked, playedKeys(matchRows), availabilityOf(matchRows)) : [];
  const finals = pairs.length === 0 && matchRows.every((m) => m.scoreA !== null);
  if (finals) pairs = drawFinals(ranked);
  if (pairs.length === 0) return null;

  const next = tournament.currentRound + 1;
  const token = crypto.randomUUID();
  const statements = [
    repo.advance(db, evening.id, tournament.currentRound, next, token),
    ...repo.insertMatches(db, evening.id, next, token, pairs, freeCourtsOf(matchRows, evening.courts), withdrawn)
  ];
  const results = (await db.batch(statements as unknown as Parameters<Db['batch']>[0])) as unknown as unknown[][];
  // Un autre score a apparié avant nous, sur un état que nous n'avions pas vu : on recommence.
  if (results[0].length === 0) return essais > 1 ? schedule(db, evening, now, essais - 1) : null;
  return { matches: pairs.length, finals };
}
