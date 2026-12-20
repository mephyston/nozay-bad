import { type Db } from '@nba/db';
import { rankPool, standingsOf, type Entry } from './tournament';
import { drawFinals, drawRound, playedKeys } from './tournament-draw';
import { TournamentRepository, type EntryRow, type MatchRow } from './tournament.repository';

export const toEntry = (e: EntryRow): Entry => ({ teamId: e.teamId, pool: e.pool, seed: e.seed, withdrawn: e.withdrawnAt !== null });

/** Les repos de chaque équipe engagée, sur les tours déjà tirés. */
export function restsOf(entries: EntryRow[], matches: MatchRow[], uptoRound: number): Map<number, number> {
  const rests = new Map<number, number>();
  for (let r = 1; r <= uptoRound; r++) {
    const playing = new Set(matches.filter((m) => m.round === r && m.finalRank === null).flatMap((m) => [m.teamAId, m.teamBId]));
    for (const e of entries) if (!playing.has(e.teamId) && e.withdrawnAt === null) rests.set(e.teamId, (rests.get(e.teamId) ?? 0) + 1);
  }
  return rests;
}

/**
 * Tire le tour suivant dès que tous les scores du tour en cours sont saisis (RF-BLK-006) :
 * un tour de plus, ou les finales de classement après le dernier. Gardé par le jeton : deux
 * derniers scores saisis au même instant ne tirent qu'une fois. Rend le tour tiré, ou `null`.
 */
export async function advanceIfComplete(db: Db, eveningId: number, courts: number): Promise<number | null> {
  const repo = new TournamentRepository();
  const tournament = await repo.find(db, eveningId);
  if (!tournament || tournament.currentRound > tournament.rounds) return null;
  const [entryRows, matchRows] = await Promise.all([repo.entries(db, eveningId), repo.matches(db, eveningId)]);
  const withdrawn = new Set(entryRows.filter((e) => e.withdrawnAt !== null).map((e) => e.teamId));
  const current = matchRows.filter((m) => m.round === tournament.currentRound);

  // Une équipe retirée perd d'office ses matchs du tour en cours, même tirés après son retrait.
  const forfeits = current.filter((m) => m.scoreA === null && (withdrawn.has(m.teamAId) || withdrawn.has(m.teamBId)));
  if (forfeits.length > 0) {
    const statements = forfeits.flatMap((m) => repo.forfeit(db, m, withdrawn.has(m.teamAId) ? m.teamAId : m.teamBId));
    await db.batch(statements as unknown as Parameters<Db['batch']>[0]);
    return advanceIfComplete(db, eveningId, courts);
  }
  if (current.some((m) => m.scoreA === null)) return null;

  const standings = standingsOf(entryRows.map(toEntry), matchRows);
  const poolA = rankPool(standings, 'A');
  const poolB = rankPool(standings, 'B');
  const next = tournament.currentRound + 1;
  const lastRound = tournament.currentRound >= tournament.rounds;
  const round = lastRound ? null : drawRound(poolA, poolB, playedKeys(matchRows), restsOf(entryRows, matchRows, tournament.currentRound));
  // Sans plus aucune rencontre possible, on passe aux finales.
  const pairs = round && round.pairs.length > 0 ? round.pairs : drawFinals(poolA, poolB).pairs;
  const target = round && round.pairs.length > 0 ? next : tournament.rounds + 1;

  const token = crypto.randomUUID();
  const statements = [repo.advance(db, eveningId, tournament.currentRound, target, token), ...repo.insertRound(db, eveningId, target, token, pairs, courts, withdrawn)];
  const results = (await db.batch(statements as unknown as Parameters<Db['batch']>[0])) as unknown as unknown[][];
  // Un autre écran a tiré ce tour le premier : rien à annoncer.
  if (results[0].length === 0) return null;
  // Un tour fait tout entier de forfaits est déjà complet : on enchaîne.
  return (await advanceIfComplete(db, eveningId, courts)) ?? target;
}
