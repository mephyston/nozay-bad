import { describe, it, expect, beforeEach } from 'vitest';
import { sql } from 'drizzle-orm';
import { setupMockDb } from '@nba/db/test-utils';
import { type Db } from '@nba/db';
import { loadLineup } from './handler';
import { saveTeam } from '../save-team/handler';
import { saveChampionshipDays } from '../save-championship-days/handler';
import { lineupSlotsTable, playerRankingsTable, teamFixturesTable } from '../shared/schema';

const NOW = new Date('2026-10-01T10:00:00Z');
const SEASON = '26-27';
const WEEKS = ['2026-10-05', '2026-10-12', '2026-10-19', '2026-10-26', '2026-11-02'];

/**
 * La titularisation lue sur la base : une rencontre par composition, et non une par ligne ;
 * et un historique déclaré incomplet quand l'équipe du dessus n'a rien saisi.
 */
describe('composition — historique de titularisation', () => {
  let db: Db;
  let upper: { id: number };
  let lower: { id: number };
  let dayIds: number[];

  beforeEach(async () => {
    ({ db } = await setupMockDb());
    await saveChampionshipDays(
      db,
      { seasonCode: SEASON, championship: 'icd_masculin', days: WEEKS.map((weekStart, i) => ({ number: i + 1, weekStart })) },
      NOW
    );
    dayIds = (await db.all<{ id: number }>(sql`SELECT id FROM championship_days ORDER BY number`)).map((d) => d.id);
    upper = await saveTeam(db, { seasonCode: SEASON, championship: 'icd_masculin', division: 'D1', number: 6 }, NOW);
    lower = await saveTeam(db, { seasonCode: SEASON, championship: 'icd_masculin', division: 'D1', number: 7 }, NOW);

    await db.insert(playerRankingsTable).values({
      licence: '10000001', eloDate: '2026-09-01', seasonCode: SEASON, lastName: 'DUPONT', firstName: 'Jean',
      gender: 'H', category: 'Senior', mutation: 'none', singles: 'D8', doubles: 'D8', mixed: 'D8',
      singlesRank: null, doublesRank: null, mixedRank: null, cpphSingles: null, cpphDoubles: null, cpphMixed: null,
      source: 'import', updatedAt: NOW
    });
  });

  /** Une rencontre de l'équipe sur la journée, et le joueur en SH1 et DH1 s'il est donné. */
  async function fixture(teamId: number, day: number, withPlayer = true) {
    const [row] = await db
      .insert(teamFixturesTable)
      .values({ teamId, dayId: dayIds[day - 1], createdAt: NOW })
      .returning();
    if (!withPlayer) return;
    await db.insert(lineupSlotsTable).values([
      { fixtureId: row.id, discipline: 'SH', position: 1, licence1: '10000001', updatedAt: NOW },
      { fixtureId: row.id, discipline: 'DH', position: 1, licence1: '10000001', licence2: '10000002', updatedAt: NOW }
    ]);
  }

  const compose = () =>
    loadLineup(db, {
      teamId: lower.id,
      dayNumber: 5,
      override: [{ discipline: 'SH', position: 1, licence1: '10000001' }]
    });

  it('un SH1 et un DH1 le même soir font une rencontre, pas deux', async () => {
    // Deux rencontres en NBA-6, deux lignes chacune : quatre lignes, deux rencontres.
    await fixture(upper.id, 1);
    await fixture(upper.id, 2);
    await fixture(upper.id, 3, false);
    await fixture(upper.id, 4, false);

    const view = await compose();
    expect(view.warnings.map((w) => w.code)).not.toContain('W5');
  });

  it('au-delà de trois rencontres au-dessus, le joueur ne redescend plus', async () => {
    for (const day of [1, 2, 3, 4]) await fixture(upper.id, day);

    const view = await compose();
    const issue = view.warnings.find((w) => w.code === 'W5');
    expect(issue?.message).toContain('4 rencontres');
    expect(view.warnings.map((w) => w.code)).not.toContain('W8');
  });

  it("dit que l'historique est incomplet quand l'équipe du dessus n'a rien saisi", async () => {
    await fixture(upper.id, 1);
    await fixture(upper.id, 2, false);
    // Journées 3 et 4 : aucune rencontre enregistrée pour NBA-6.

    const view = await compose();
    const issue = view.warnings.find((w) => w.code === 'W8');
    expect(issue?.message).toMatch(/\(J2, J3, J4\)/);
  });

  it('une équipe du dessus forfait sur la journée fait perdre celle du dessous (art. 7.3.3)', async () => {
    for (const day of [1, 2, 3, 4]) await fixture(upper.id, day, false);
    await db.insert(teamFixturesTable).values({ teamId: upper.id, dayId: dayIds[4], status: 'forfeit', createdAt: NOW });

    const view = await compose();
    expect(view.warnings.find((w) => w.code === 'W11')?.message).toMatch(/déclarée forfait/);
  });
});
