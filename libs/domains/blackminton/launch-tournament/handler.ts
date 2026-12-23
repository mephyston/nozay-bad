import { AppError, type Db } from '@nba/db';
import { parisNow, type EventInfo } from '../shared/evening';
import { organizerEvening } from '../shared/organizer';
import { loadLineup } from '../shared/lineup.repository';
import { captainFor, tournamentTeams } from '../shared/lineup';
import { TeamRepository } from '../shared/team.repository';
import { rankStandings, seedEntries, standingsOf } from '../shared/tournament';
import { pairFree } from '../shared/tournament-draw';
import { TournamentRepository } from '../shared/tournament.repository';
import { LaunchTournamentRepository } from './repository';

/**
 * L'organisateur lance le tournoi (RF-BLK-006) : les équipes qui ont au moins un joueur
 * présent entrent dans une poule unique, par force, et les premiers matchs sont appariés par
 * force, sur les terrains. Les matchs de poule s'enchaînent ensuite jusqu'à l'heure des finales.
 * Une équipe sans capitaine en reçoit un, désigné d'office (RF-BLK-003).
 */
export async function launchTournament(db: Db, event: EventInfo | null | undefined, input: { launchedBy: string }, now: Date = new Date()) {
  const evening = await organizerEvening(db, event, now);
  if (await new TournamentRepository().find(db, evening.id)) throw new AppError('Le tournoi est déjà lancé.', 409);
  // Un lancement d'essai avant le jour J figerait les équipes pour de bon : il ne se refait pas.
  if (parisNow(now).slice(0, 10) < evening.event.startsAt.slice(0, 10)) throw new AppError('Le tournoi se lance le soir même.', 409);
  const teams = tournamentTeams(await loadLineup(db, evening.id));
  if (teams.length < 2) throw new AppError('Il faut au moins deux équipes avec un joueur présent pour lancer le tournoi.', 409);

  const entries = seedEntries(teams.map((t) => t.id));
  const standings = standingsOf(entries, []);
  const first = pairFree(rankStandings(standings), new Map(), { busy: new Set(), counts: new Map() });
  const token = crypto.randomUUID();
  const captains = teams.filter((t) => t.captainPlayerId === null).flatMap((t) => {
    const id = captainFor(t.players);
    return id ? [new TeamRepository().fillCaptain(db, t.id, id)] : [];
  });
  const statements = [
    ...captains,
    ...new LaunchTournamentRepository().launch(db, evening.id, token, input.launchedBy, entries, now),
    ...new TournamentRepository().insertMatches(db, evening.id, 1, token, first, Array.from({ length: evening.courts }, (_, i) => i + 1), new Set())
  ];
  try {
    await db.batch(statements as unknown as Parameters<Db['batch']>[0]);
  } catch (e) {
    if (/UNIQUE/i.test(`${(e as Error)?.message} ${String((e as { cause?: unknown })?.cause ?? '')}`)) throw new AppError('Le tournoi est déjà lancé.', 409);
    throw e;
  }
  return { teams: teams.length };
}
