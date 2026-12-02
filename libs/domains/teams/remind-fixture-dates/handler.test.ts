import { describe, it, expect, beforeEach } from 'vitest';
import { sql } from 'drizzle-orm';
import { setupMockDb } from '@nba/db/test-utils';
import { type Db } from '@nba/db';
import { insertMemberFixture } from '@nba/members/test-fixtures';
import { pushMessagesTable } from '@nba/notifications/schema';
import { remindFixtureDates } from './handler';
import { saveTeam } from '../save-team/handler';
import { saveTeamStaff } from '../save-team-staff/handler';
import { saveChampionshipDays } from '../save-championship-days/handler';
import { publishRosters } from '../publish-rosters/handler';
import { championshipDaysTable, teamFixturesTable } from '../shared/schema';

const NOW = new Date('2026-11-26T07:00:00Z');
const TODAY = '2026-11-26';
const SEASON = '26-27';
const CAPTAIN = '07104079';
const VICE = '07104080';

describe('relance des dates de rencontre', () => {
  let db: Db;
  let teamId: number;

  beforeEach(async () => {
    ({ db } = await setupMockDb());
    await db.run(sql`INSERT INTO seasons (code, name, start_date, end_date, active, created_at) VALUES (${SEASON}, 'S', '2026-09-01', '2027-08-31', 1, 0)`);
    const seasonId = (await db.get<{ id: number }>(sql`SELECT id FROM seasons WHERE code=${SEASON}`))!.id;
    for (const [licence, email] of [[CAPTAIN, 'capitaine@example.org'], [VICE, 'vice@example.org']]) {
      await insertMemberFixture(db, {
        licence, seasonId, lastName: 'Staff', firstName: licence, gender: 'M', birthDate: '1980-01-01', type: 'Adulte', importedAt: NOW, email
      } as any);
    }
    await publishRosters(db, { seasonCode: SEASON, championship: 'icd_mixte', published: true }, NOW);
    teamId = (await saveTeam(db, { seasonCode: SEASON, championship: 'icd_mixte', division: 'D2', number: 2 }, NOW)).id;
    await saveTeamStaff(db, { teamId, captainLicence: CAPTAIN, viceCaptainLicence: VICE }, NOW);
    // Semaine du lundi 30 novembre : dans les sept jours qui suivent le jeudi 26.
    await saveChampionshipDays(db, { seasonCode: SEASON, championship: 'icd_mixte', days: [{ number: 4, weekStart: '2026-11-30' }] }, NOW);
  });

  const messages = async () => (await db.select().from(pushMessagesTable).all()).filter((m: any) => m.source?.startsWith('teams:fixture-date-reminder'));
  const day = async () => (await db.select().from(championshipDaysTable).all())[0];

  it('relance le capitaine et le vice-capitaine une semaine avant, une seule fois', async () => {
    expect((await remindFixtureDates(db, { seasonCode: SEASON, today: TODAY }, NOW)).reminded).toEqual([{ teamId, dayNumber: 4 }]);
    const [message] = await messages();
    expect(message).toMatchObject({ title: expect.stringContaining('date à saisir'), category: 'interclubs', url: `/equipes/${teamId}/journee/4` });
    expect(message.title).toContain('-2');
    expect(message.body).toContain('semaine du 30 novembre');
    expect(message).toMatchObject({ target: 'emails', targetDetail: expect.stringContaining('staff') });

    const tomorrow = new Date(NOW.getTime() + 24 * 60 * 60 * 1000);
    expect((await remindFixtureDates(db, { seasonCode: SEASON, today: '2026-11-27' }, tomorrow)).reminded).toEqual([]);
  });

  it('se tait quand le capitaine a daté la rencontre', async () => {
    await db.insert(teamFixturesTable).values({ teamId, dayId: (await day()).id, playedAt: '2026-12-01T20:30', createdAt: NOW });
    expect((await remindFixtureDates(db, { seasonCode: SEASON, today: TODAY }, NOW)).reminded).toEqual([]);
  });

  it("se tait pour une équipe exempte, et pour une journée trop lointaine", async () => {
    await db.insert(teamFixturesTable).values({ teamId, dayId: (await day()).id, status: 'bye', createdAt: NOW });
    expect((await remindFixtureDates(db, { seasonCode: SEASON, today: TODAY }, NOW)).reminded).toEqual([]);
    expect((await remindFixtureDates(db, { seasonCode: SEASON, today: '2026-11-20' }, NOW)).reminded).toEqual([]);
  });

  it("au jour fixé par le comité, réclame l'heure et le lieu", async () => {
    await db.update(championshipDaysTable).set({ matchDate: '2026-12-06' });
    await remindFixtureDates(db, { seasonCode: SEASON, today: TODAY }, NOW);
    const [message] = await messages();
    expect(message.body).toContain("L'heure et le lieu de la rencontre du dimanche 6 décembre");
  });

  it("ignore les championnats dont les effectifs ne sont pas publiés", async () => {
    await publishRosters(db, { seasonCode: SEASON, championship: 'icd_mixte', published: false }, NOW);
    expect((await remindFixtureDates(db, { seasonCode: SEASON, today: TODAY }, NOW)).reminded).toEqual([]);
  });
});
