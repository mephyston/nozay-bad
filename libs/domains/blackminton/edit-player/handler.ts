import { AppError, type Db } from '@nba/db';
import { includesTournament, type EventInfo } from '../shared/evening';
import { eveningPlayer, organizerEvening } from '../shared/organizer';
import { EveningClosedError } from '../shared/errors';
import { cleanName, toPlayerView, type PlayerView } from '../shared/player-view';
import { TeamRepository } from '../shared/team.repository';
import type { Formula, Level } from '../shared/schema';
import { EditPlayerRepository } from './repository';

export interface EditPlayerInput {
  playerId: number;
  firstName?: string;
  lastName?: string;
  formula?: Formula;
  level?: Level | null;
  photoConsent?: boolean;
}

/**
 * Un organisateur corrige un inscrit depuis l'admin (RF-BLK-002), jusqu'à la clôture de la
 * soirée : nom, formule, niveau, photos. Un joueur payé qui passe à une formule plus chère
 * doit la différence (RF-BLK-004) : le dû se recalcule seul. Passer au jeu libre fait
 * quitter l'équipe, dans le même lot.
 */
export async function editPlayer(db: Db, event: EventInfo | null | undefined, input: EditPlayerInput, now: Date = new Date()): Promise<PlayerView> {
  const evening = await organizerEvening(db, event, now);
  const target = await eveningPlayer(db, evening, input.playerId);

  const formula = input.formula ?? target.formula;
  const level = includesTournament(formula) ? (input.level ?? target.level) : null;
  if (includesTournament(formula) && !level) throw new AppError(`Indiquez le niveau de ${target.firstName} : sa formule comprend le tournoi.`, 400);
  const firstName = input.firstName !== undefined ? cleanName(input.firstName) : target.firstName;
  const lastName = input.lastName !== undefined ? cleanName(input.lastName) : target.lastName;
  if (!firstName || !lastName) throw new AppError('Le prénom et le nom ne peuvent pas être vides.', 400);

  const teams = new TeamRepository();
  const leaving = includesTournament(formula) ? [] : teams.leaveStatements(db, target, now);
  const written = await new EditPlayerRepository().update(db, target.id, {
    firstName,
    lastName,
    formula,
    level,
    ...(input.photoConsent !== undefined ? { photoConsent: input.photoConsent } : {}),
    updatedAt: now
  }, leaving);
  if (!written) throw new EveningClosedError();
  return toPlayerView((await teams.findPlayer(db, target.id))!, evening);
}
