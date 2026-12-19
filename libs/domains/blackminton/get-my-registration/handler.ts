import { type Db } from '@nba/db';
import type { EventInfo } from '../shared/evening';
import { openEvening } from '../shared/open-evening';
import { cleanEmail, toPlayerView } from '../shared/player-view';
import { TeamRepository } from '../shared/team.repository';
import { toTeamView } from '../shared/team-view';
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
  // Je vois la composition de ma seule équipe ; d'une autre, seulement son nom (RF-BLK-003).
  const teams = new TeamRepository();
  const myTeam = me?.teamId ? await teams.findById(db, me.teamId) : undefined;
  const team = myTeam ? toTeamView(myTeam, await teams.members(db, myTeam.id)) : null;
  const teamNames: Record<number, string> = {};
  for (const id of new Set(added.map((p) => p.teamId).filter((t): t is number => !!t))) {
    const t = await teams.findById(db, id);
    if (t) teamNames[id] = t.name;
  }
  const mine = me ? toPlayerView(me, evening) : null;
  return {
    eventId: evening.eventId,
    registrationState: evening.registrationState,
    registrationClosesAt: evening.effectiveClosesAt,
    me: mine,
    registeredBy: registrant ? { firstName: registrant.firstName, lastName: registrant.lastName } : null,
    added: views,
    team,
    teamNames,
    totalCents: (mine?.priceCents ?? 0) + views.reduce((sum, p) => sum + p.priceCents, 0)
  };
}
