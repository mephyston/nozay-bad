import { AppError, type Db } from '@nba/db';
import type { EventInfo } from '../shared/evening';
import { organizerEvening } from '../shared/organizer';
import { loadLineup } from '../shared/lineup.repository';
import { captainFor, tournamentTeams } from '../shared/lineup';
import { TeamRepository } from '../shared/team.repository';
import { capacityOf, rankPool, roundsFor, seedPools, standingsOf } from '../shared/tournament';
import { drawRound } from '../shared/tournament-draw';
import { TournamentRepository } from '../shared/tournament.repository';
import { LaunchTournamentRepository } from './repository';

/**
 * L'organisateur lance le tournoi (RF-BLK-006) : les équipes qui ont au moins un joueur
 * présent sont réparties en deux poules par force, et le premier tour est tiré. Une équipe
 * sans capitaine en reçoit un, désigné d'office (RF-BLK-003). `rounds` :
 * le nombre de tours, par défaut celui que l'outil propose.
 */
export async function launchTournament(db: Db, event: EventInfo | null | undefined, input: { rounds?: number; launchedBy: string }, now: Date = new Date()) {
  const evening = await organizerEvening(db, event, now);
  if (await new TournamentRepository().find(db, evening.id)) throw new AppError('Le tournoi est déjà lancé.', 409);
  const teams = tournamentTeams(await loadLineup(db, evening.id));
  if (teams.length < 2) throw new AppError('Il faut au moins deux équipes avec un joueur présent pour lancer le tournoi.', 409);

  const plan = roundsFor(teams.length, evening.courts, capacityOf(evening.tournamentStartsAt, evening.tournamentEndsAt, evening.matchMinutes));
  const rounds = input.rounds ?? plan.proposed;
  if (rounds < 1 || rounds > plan.max) throw new AppError(`De 1 à ${plan.max} tours : au-delà, une équipe rejouerait un adversaire.`, 400);

  const entries = seedPools(teams.map((t) => t.id));
  const standings = standingsOf(entries, []);
  const first = drawRound(rankPool(standings, 'A'), rankPool(standings, 'B'), new Set(), new Map());
  const token = crypto.randomUUID();
  const captains = teams.filter((t) => t.captainPlayerId === null).flatMap((t) => {
    const id = captainFor(t.players);
    return id ? [new TeamRepository().fillCaptain(db, t.id, id)] : [];
  });
  const statements = [
    ...captains,
    ...new LaunchTournamentRepository().launch(db, evening.id, rounds, token, input.launchedBy, entries, now),
    ...new TournamentRepository().insertRound(db, evening.id, 1, token, first.pairs, evening.courts, new Set())
  ];
  try {
    await db.batch(statements as unknown as Parameters<Db['batch']>[0]);
  } catch (e) {
    if (/UNIQUE/i.test(`${(e as Error)?.message} ${String((e as { cause?: unknown })?.cause ?? '')}`)) throw new AppError('Le tournoi est déjà lancé.', 409);
    throw e;
  }
  return { rounds, teams: teams.length };
}
