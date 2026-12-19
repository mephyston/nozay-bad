import { type Db } from '@nba/db';
import type { EventInfo } from '../shared/evening';
import { openEvening } from '../shared/open-evening';
import { cleanEmail, toPlayerView } from '../shared/player-view';
import { MyRegistrationRepository } from './repository';
import type { MyRegistration } from './dto';

/**
 * L'inscription de l'adresse connectée et celles qu'elle a saisies. Un adulte inscrit par
 * un autre voit la sienne et qui l'a inscrit, jamais les autres joueurs de son inscripteur.
 */
export async function getMyRegistration(db: Db, event: EventInfo | null | undefined, email: string, now: Date = new Date()): Promise<MyRegistration> {
  const evening = await openEvening(db, event, now);
  const repo = new MyRegistrationRepository();
  const me = await repo.findByEmail(db, evening.id, cleanEmail(email));
  const added = me ? await repo.addedBy(db, me.id) : [];
  const registrant = me?.registrantId ? await repo.findById(db, me.registrantId) : undefined;

  const views = added.map((p) => toPlayerView(p, evening));
  const mine = me ? toPlayerView(me, evening) : null;
  return {
    eventId: evening.eventId,
    registrationState: evening.registrationState,
    registrationClosesAt: evening.effectiveClosesAt,
    me: mine,
    registeredBy: registrant ? { firstName: registrant.firstName, lastName: registrant.lastName } : null,
    added: views,
    totalCents: (mine?.priceCents ?? 0) + views.reduce((sum, p) => sum + p.priceCents, 0)
  };
}
