import { AppError, type Db } from '@nba/db';
import type { EventInfo } from '../shared/evening';
import { portalActor } from '../shared/portal-actor';
import type { TeamWish } from '../shared/schema';
import { SetTeamWishRepository } from './repository';

export interface SetTeamWishInput {
  eventId: number;
  email: string;
  wish: TeamWish;
}

/**
 * Le groupe dit, jusqu'à la clôture des inscriptions, s'il veut jouer seul ou s'il accepte
 * d'être complété (RF-BLK-002, RF-BLK-005). Seul qui a ouvert le groupe en décide.
 */
export async function setTeamWish(db: Db, event: EventInfo | null | undefined, input: SetTeamWishInput, now: Date = new Date()) {
  const { actor } = await portalActor(db, event, input.email, now);
  if (actor.registrantId !== null) throw new AppError("Seule la personne qui a inscrit le groupe choisit s'il joue seul.", 403);
  await new SetTeamWishRepository().set(db, actor.id, input.wish, now);
  return { wish: input.wish };
}
