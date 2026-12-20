import { AppError, type Db } from '@nba/db';
import type { EventInfo } from '../shared/evening';
import { organizerEvening } from '../shared/organizer';
import { loadLineup } from '../shared/lineup.repository';
import { TeamRepository } from '../shared/team.repository';
import { TournamentRepository } from '../shared/tournament.repository';
import { drawTeamName } from '../shared/team-names';
import { generateTeamCode, teamNameKey, TEAM_MAX } from '../shared/teams';
import type { MovePlayersInput, MovePlayersOutput } from './dto';
import { MovePlayersRepository } from './repository';

const LAUNCHED = 'Le tournoi est lancé : les équipes ne bougent plus.';

/**
 * L'organisateur, depuis l'onglet Équipes, glisse un joueur ou tout un groupe d'inscription
 * vers une équipe, vers une équipe nouvelle ou hors des équipes (RF-BLK-005). Tout le groupe
 * passe ou personne : une équipe ne dépasse pas 6 joueurs.
 */
export async function movePlayers(db: Db, event: EventInfo | null | undefined, input: MovePlayersInput, now: Date = new Date()): Promise<MovePlayersOutput> {
  const evening = await organizerEvening(db, event, now);
  if (await new TournamentRepository().find(db, evening.id)) throw new AppError(LAUNCHED, 409);
  const ids = [...new Set(input.playerIds)];
  const lineup = await loadLineup(db, evening.id);
  const all = new Map([...lineup.seeking, ...lineup.teams.flatMap((t) => t.players)].map((p) => [p.id, p]));
  const moving = ids.map((id) => all.get(id));
  if (moving.some((p) => !p)) throw new AppError("Un joueur n'est pas inscrit au tournoi de cette soirée.", 409);

  const repo = new MovePlayersRepository();
  const oldTeams = (target: number | null) => [...new Set(moving.map((p) => p!.teamId).filter((t): t is number => t !== null && t !== target))];

  if (!input.newTeam) {
    const team = input.teamId === null ? null : lineup.teams.find((t) => t.id === input.teamId);
    if (input.teamId !== null && !team) throw new AppError('Équipe introuvable pour cette soirée.', 404);
    if (team && team.players.filter((p) => !ids.includes(p.id)).length + ids.length > TEAM_MAX) {
      throw new AppError(`« ${team.name} » dépasserait ${TEAM_MAX} joueurs.`, 409);
    }
    if (moving.every((p) => p!.teamId === input.teamId)) return { teamId: input.teamId, teamName: team?.name ?? null, moved: 0 };
    const moved = await repo.move(db, evening.id, ids, input.teamId, oldTeams(input.teamId), now);
    if (moved === 0) throw new AppError("Les équipes ont changé entre-temps : l'écran se met à jour.", 409);
    return { teamId: input.teamId, teamName: team?.name ?? null, moved };
  }

  // Un nom pris entre la lecture et l'écriture fait échouer le lot entier : on retire une fois.
  for (let attempt = 0; ; attempt++) {
    const name = drawTeamName(await new TeamRepository().nameKeys(db, evening.id));
    const draft = { name, nameKey: teamNameKey(name), code: generateTeamCode() };
    try {
      const moved = await repo.move(db, evening.id, ids, draft, oldTeams(null), now);
      if (moved === 0) throw new AppError("Les équipes ont changé entre-temps : l'écran se met à jour.", 409);
      return { teamId: await repo.teamIdByCode(db, draft.code), teamName: name, moved };
    } catch (e) {
      if (attempt > 0 || !/UNIQUE/i.test(String((e as Error)?.message ?? e) + String((e as { cause?: unknown })?.cause ?? ''))) throw e;
    }
  }
}
