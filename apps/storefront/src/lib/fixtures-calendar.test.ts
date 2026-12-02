import { describe, expect, it } from 'vitest';
import type { ClubFixture } from './club-fixtures';
import { buildCalendar, calendarFrame, fixturesOfMonth, groupFixturesByWeek, journeysLabel, placeFixture, resolveMonth, shiftMonth } from './fixtures-calendar';

const fixture = (extra: Partial<ClubFixture> = {}): ClubFixture => ({
  teamId: 1, teamNumber: 1, colorIndex: 0, teamName: 'XYZ-1', championshipLabel: 'Mixte', championshipShortLabel: 'ICD Mixte',
  divisionLabel: 'D2', dayNumber: 3, slot: 1, dayLabel: null, weekStart: '2026-12-07', weekEnd: '2026-12-13',
  date: null, dateSource: null, opponent: null, venue: null, matchDays: [1, 2, 3, 4, 5], ...extra
});

// Semaine du lundi 7 au dimanche 13 décembre 2026.
const WEEK = ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13'];

describe('grille mensuelle des rencontres', () => {
  it('couvre le mois en semaines entières, du lundi au dimanche', () => {
    const frame = calendarFrame('2026-12');
    expect(frame).toMatchObject({ label: 'Décembre 2026', from: '2026-11-30', to: '2027-01-03', previous: '2026-11', next: '2027-01' });
    expect(frame.weeks).toHaveLength(5);
    expect(frame.weeks.every((w) => w.length === 7)).toBe(true);
  });

  it('retombe sur le mois courant quand le paramètre est absent ou mal formé', () => {
    expect(resolveMonth(null, '2026-12-02')).toBe('2026-12');
    expect(resolveMonth('2026-13', '2026-12-02')).toBe('2026-12');
    expect(resolveMonth('2027-02', '2026-12-02')).toBe('2027-02');
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
  });

  it('pose une rencontre datée par le capitaine sur sa case', () => {
    expect(placeFixture(fixture({ date: '2026-12-09T20:30', dateSource: 'captain' }), WEEK)).toMatchObject({ column: 3, span: 1, certainty: 'confirmed' });
  });

  it("le jour du comité sans heure du capitaine reste « heure à confirmer »", () => {
    expect(placeFixture(fixture({ date: '2026-12-13', dateSource: 'committee', matchDays: [7] }), WEEK)).toMatchObject({ column: 7, span: 1, certainty: 'time' });
  });

  it('étale une rencontre sans date sur les jours où son championnat se joue', () => {
    expect(placeFixture(fixture(), WEEK)).toMatchObject({ column: 1, span: 5, certainty: 'date' });
    expect(placeFixture(fixture({ matchDays: [6, 7] }), WEEK)).toMatchObject({ column: 6, span: 2, certainty: 'date' });
  });

  it('ignore une rencontre hors de la semaine', () => {
    expect(placeFixture(fixture({ weekStart: '2026-12-14', weekEnd: '2026-12-20' }), WEEK)).toBeNull();
    expect(placeFixture(fixture({ date: '2026-12-15T20:00', dateSource: 'captain' }), WEEK)).toBeNull();
  });

  it('range les rencontres datées avant les bandes « date à confirmer »', () => {
    const calendar = buildCalendar('2026-12', [fixture({ teamId: 2 }), fixture({ date: '2026-12-10T20:00', dateSource: 'captain' })]);
    const week = calendar.weeks.find((w) => w.days[0] === '2026-12-07')!;
    expect(week.items.map((i) => i.certainty)).toEqual(['confirmed', 'date']);
  });

  it('retient pour la liste du mois les rencontres datées dans le mois ou dont la semaine le touche', () => {
    const list = fixturesOfMonth('2026-12', [
      fixture({ date: '2026-12-09T20:00', dateSource: 'captain' }),
      fixture({ date: '2027-01-05T20:00', dateSource: 'captain' }),
      fixture({ weekStart: '2026-11-30', weekEnd: '2026-12-06' }),
      fixture({ weekStart: '2026-11-23', weekEnd: '2026-11-29' })
    ]);
    expect(list).toHaveLength(2);
  });
});

describe('liste groupée par semaine', () => {
  it('range les datées en détail et les autres sous « date à préciser », semaine par semaine', () => {
    const weeks = groupFixturesByWeek([
      fixture({ teamId: 3, colorIndex: 2 }),
      fixture({ teamId: 2, date: '2026-12-10T20:00', dateSource: 'captain' }),
      fixture({ teamId: 1, date: '2026-12-08T20:30', dateSource: 'captain' }),
      fixture({ teamId: 4, weekStart: '2026-11-30', weekEnd: '2026-12-06' })
    ]);
    expect(weeks.map((w) => w.label)).toEqual(['semaine du 30/11/26 au 06/12/26', 'semaine du 07/12/26 au 13/12/26']);
    expect(weeks[1].journeys).toBe('Journée 3');
    expect(weeks[1].dated.map((f) => f.teamId)).toEqual([1, 2]);
    expect(weeks[1].undated.map((f) => f.teamId)).toEqual([3]);
  });

  it('une rencontre reportée hors de sa semaine suit sa date', () => {
    const [week] = groupFixturesByWeek([fixture({ date: '2026-12-15T20:00', dateSource: 'captain' })]);
    expect(week.weekStart).toBe('2026-12-14');
  });
});

describe('journées en tête de semaine', () => {
  it('nomme la journée, plusieurs quand les championnats diffèrent, et les journées particulières', () => {
    expect(journeysLabel([fixture({ dayNumber: 5 }), fixture({ dayNumber: 5, slot: 2 })])).toBe('Journée 5');
    expect(journeysLabel([fixture({ dayNumber: 5 }), fixture({ dayNumber: 2 })])).toBe('Journées 2 et 5');
    expect(journeysLabel([fixture({ dayNumber: 5 }), fixture({ dayNumber: 9, dayLabel: 'Barrages aller' })])).toBe('Journée 5 · Barrages aller');
  });
});
