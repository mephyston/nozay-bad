import { AppError, type Db } from '@nba/db';
import { includesTournament, type EventInfo } from '../shared/evening';
import { portalActor } from '../shared/portal-actor';
import { TeamNameTakenError } from '../shared/errors';
import { cleanName } from '../shared/player-view';
import { TeamRepository } from '../shared/team.repository';
import { toTeamView, type TeamView } from '../shared/team-view';
import { generateTeamCode, TEAM_NAME_MAX, teamNameKey } from '../shared/teams';
import { CreateTeamRepository } from './repository';

export interface CreateTeamInput {
  eventId: number;
  email: string;
  name: string;
  completable: boolean;
}

/**
 * Un adulte inscrit au tournoi crée son équipe et y entre (RF-BLK-003). Il reçoit le code
 * à partager, fixé une fois pour toutes.
 */
export async function createTeam(db: Db, event: EventInfo | null | undefined, input: CreateTeamInput, now: Date = new Date()): Promise<TeamView> {
  const { evening, actor } = await portalActor(db, event, input.email, now);
  if (!includesTournament(actor.formula)) throw new AppError("Votre formule ne comprend pas le tournoi : passez à « Tournoi » ou « Les deux » pour créer une équipe.", 409);
  if (actor.teamId) throw new AppError("Vous êtes déjà dans une équipe : quittez-la d'abord.", 409);

  const name = cleanName(input.name);
  if (!name || name.length > TEAM_NAME_MAX) throw new AppError(`Le nom d'équipe compte de 1 à ${TEAM_NAME_MAX} caractères.`, 400);
  const teams = new TeamRepository();
  const nameKey = teamNameKey(name);
  if (await teams.nameTaken(db, evening.id, nameKey)) throw new TeamNameTakenError(name);

  // Le code est unique sur toutes les soirées : on retire en cas de collision, rare.
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = generateTeamCode();
    try {
      const created = await new CreateTeamRepository().create(db, { eveningId: evening.id, name, nameKey, code, completable: input.completable, createdAt: now }, actor.id, now);
      if (!created) throw new AppError("Vous êtes déjà dans une équipe : quittez-la d'abord.", 409);
      const team = (await teams.findByCode(db, evening.id, code))!;
      return toTeamView(team, await teams.members(db, team.id));
    } catch (error) {
      const message = String((error as Error)?.message);
      if (/name_idx|name_key/i.test(message)) throw new TeamNameTakenError(name);
      if (!/UNIQUE/i.test(message)) throw error;
    }
  }
  throw new AppError("Impossible d'attribuer un code d'équipe. Réessayez.", 500);
}
