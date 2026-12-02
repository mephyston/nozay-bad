import { type Db } from '@nba/db';
import { getMembersBySeason } from '@nba/members-api';
import { enqueueNotification } from '@nba/notifications-api';
import { getClubSettings } from '@nba/club/settings';
import { CHAMPIONSHIP_RULES, type Championship } from '../shared/championship';
import { teamName } from '../shared/team-name';
import { normalizeLicence } from '../shared/ranking';
import { shiftIsoDate } from '../shared/ranking-resolution';
import { publishedChampionships } from '../shared/rosters-publication';
import { staffContacts } from '../shared/staff-contacts';
import { RemindFixtureDatesRepository } from './repository';
import type { RemindFixtureDatesInput, RemindFixtureDatesOutput } from './dto';

/** La relance part quand la semaine de la journée commence dans les sept jours. */
export const FIXTURE_DATE_REMINDER_DAYS_AHEAD = 7;

const repo = new RemindFixtureDatesRepository();

const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const DAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const dayMonth = (iso: string) => {
  const [, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]}`;
};
const frenchDay = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return `${DAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]} ${dayMonth(iso)}`;
};

/**
 * Relance le capitaine et le vice-capitaine d'une équipe dont la rencontre n'a pas encore de
 * date dans l'application, une semaine avant la journée.
 *
 * Sans date du capitaine, les adhérents ne voient qu'une semaine dans le calendrier, l'agenda
 * personnel n'a rien à inscrire et l'annonce du jour ne part pas. Le jour fixé par le comité
 * (vétérans) ne suffit pas : l'heure et le lieu manquent encore.
 *
 * Une fois par rencontre : la relance n'est pas répétée chaque matin. Les rangs exempts ou
 * forfaits ne jouent pas ; seuls les championnats aux effectifs publiés ont un staff connu
 * des adhérents.
 */
export async function remindFixtureDates(db: Db, input: RemindFixtureDatesInput, now: Date = new Date()): Promise<RemindFixtureDatesOutput> {
  const reminded: RemindFixtureDatesOutput['reminded'] = [];
  const published: Championship[] = [...(await publishedChampionships(db, input.seasonCode))];
  const teams = await repo.teams(db, input.seasonCode, published);
  if (teams.length === 0) return { reminded };

  const days = await repo.days(db, input.seasonCode, published, shiftIsoDate(input.today, 1), shiftIsoDate(input.today, FIXTURE_DATE_REMINDER_DAYS_AHEAD));
  const fixtures = await repo.fixtures(db, teams.map((t) => t.id), days.map((d) => d.id));
  const due = teams.flatMap((team) =>
    days
      .filter((day) => day.championship === team.championship)
      .filter((day) =>
        Array.from({ length: CHAMPIONSHIP_RULES[team.championship].fixturesPerDay }, (_, i) => i + 1).some((slot) => {
          const fixture = fixtures.find((f) => f.teamId === team.id && f.dayId === day.id && f.slot === slot);
          return (!fixture || fixture.status === 'scheduled') && !fixture?.playedAt;
        })
      )
      .map((day) => ({ team, day }))
  );
  if (due.length === 0) return { reminded };

  const [naming, staffByTeam, members] = await Promise.all([
    getClubSettings(db),
    repo.staff(db, due.map(({ team }) => team.id)),
    getMembersBySeason(db, input.seasonCode)
  ]);
  const byLicence = new Map(members.map((m) => [normalizeLicence(m.licence), m]));

  for (const { team, day } of due) {
    const name = teamName(naming, team);
    const { emails } = staffContacts(byLicence, staffByTeam.get(team.id) ?? []);
    if (emails.length === 0) {
      console.log(`[push] date de rencontre : ${name} sans capitaine joignable, ignorée`);
      continue;
    }
    const dayLabel = day.label ?? `J${day.number}`;
    const missing = day.matchDate
      ? `L'heure et le lieu de la rencontre du ${frenchDay(day.matchDate)} ne sont pas encore saisis.`
      : `La rencontre de la semaine du ${dayMonth(day.weekStart)} n'a pas encore de date.`;
    const result = await enqueueNotification(
      db,
      {
        title: `${name} — ${dayLabel} : date à saisir`,
        body: `${missing} Renseignez-la pour que les joueurs et le club la voient dans leur calendrier.`,
        url: `/equipes/${team.id}/journee/${day.number}`,
        target: { kind: 'emails', emails },
        targetLabel: 'emails',
        targetDetail: `staff ${name}`,
        source: `teams:fixture-date-reminder:${team.id}:J${day.number}`,
        category: 'interclubs',
        // Une seule relance par rencontre : la fenêtre couvre toute la semaine qui précède.
        skipIfSentSince: new Date(now.getTime() - (FIXTURE_DATE_REMINDER_DAYS_AHEAD + 1) * 24 * 60 * 60 * 1000)
      },
      now
    );
    if (!result.skipped) reminded.push({ teamId: team.id, dayNumber: day.number });
  }
  return { reminded };
}
