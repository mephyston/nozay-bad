import type { ClubFixture } from './club-fixtures';

/**
 * La grille mensuelle de la vue « Interclubs » : des semaines de sept jours, du lundi au
 * dimanche, et chaque rencontre posée sur les cases où elle se joue — ou peut se jouer.
 *
 * Calculée côté serveur et rendue sans JavaScript : la page reste lisible même quand le
 * script n'arrive pas, et le mois se change par un lien (partageable, retour arrière).
 */

/**
 * Ce que l'on sait du moment de la rencontre.
 *
 * - `confirmed` : le capitaine l'a datée ;
 * - `time` : le comité fixe le jour (vétérans), l'heure manque ;
 * - `date` : seule la semaine est sûre — la rencontre couvre les jours où le règlement fait
 *   jouer son championnat, du lundi au vendredi soir en départemental, le week-end en régional.
 */
export type Certainty = 'confirmed' | 'time' | 'date';

export interface CalendarItem {
  fixture: ClubFixture;
  /** Colonne de départ, 1 = lundi. */
  column: number;
  span: number;
  certainty: Certainty;
}

export interface CalendarWeek {
  /** Les sept jours, AAAA-MM-JJ, du lundi au dimanche. */
  days: string[];
  items: CalendarItem[];
}

export interface FixturesCalendar {
  /** « 2026-12 ». */
  month: string;
  label: string;
  previous: string;
  next: string;
  weeks: CalendarWeek[];
  /** Premier et dernier jour affichés : la période à demander à l'API. */
  from: string;
  to: string;
}

const MONTHS = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];

const toIso = (date: Date) => date.toISOString().slice(0, 10);
const utc = (iso: string) => new Date(`${iso.slice(0, 10)}T00:00:00Z`);
const addDays = (iso: string, days: number) => {
  const date = utc(iso);
  date.setUTCDate(date.getUTCDate() + days);
  return toIso(date);
};
/** 1 = lundi … 7 = dimanche. */
const isoWeekday = (iso: string) => utc(iso).getUTCDay() || 7;

/** Le mois demandé s'il est bien formé, sinon celui de `today`. */
export function resolveMonth(requested: string | null | undefined, today: string): string {
  return requested && /^\d{4}-(0[1-9]|1[0-2])$/.test(requested) ? requested : today.slice(0, 7);
}

export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1 + delta, 1));
  return toIso(date).slice(0, 7);
}

/** Les semaines qui couvrent le mois, sans les fixtures : de quoi demander la période à l'API. */
export function calendarFrame(month: string): Omit<FixturesCalendar, 'weeks'> & { weeks: string[][] } {
  const first = `${month}-01`;
  const last = addDays(`${shiftMonth(month, 1)}-01`, -1);
  const from = addDays(first, 1 - isoWeekday(first));
  const to = addDays(last, 7 - isoWeekday(last));
  const weeks: string[][] = [];
  for (let start = from; start <= to; start = addDays(start, 7)) {
    weeks.push(Array.from({ length: 7 }, (_, i) => addDays(start, i)));
  }
  const [y, m] = month.split('-').map(Number);
  return { month, label: `${MONTHS[m - 1]} ${y}`, previous: shiftMonth(month, -1), next: shiftMonth(month, 1), weeks, from, to };
}

/** Pose une rencontre sur une semaine de la grille ; `null` si elle n'y tombe pas. */
export function placeFixture(fixture: ClubFixture, days: string[]): CalendarItem | null {
  if (fixture.date) {
    const column = days.indexOf(fixture.date.slice(0, 10)) + 1;
    if (column === 0) return null;
    return { fixture, column, span: 1, certainty: fixture.dateSource === 'captain' ? 'confirmed' : 'time' };
  }
  // Sans date : les jours de jeu du championnat dans la semaine théorique. Une semaine sans
  // aucun jour de jeu (calendrier atypique) se montre entière plutôt que de disparaître.
  const inWeek = days.filter((day) => day >= fixture.weekStart && day <= fixture.weekEnd);
  if (inWeek.length === 0) return null;
  const playable = inWeek.filter((day) => fixture.matchDays.includes(isoWeekday(day)));
  const covered = playable.length > 0 ? playable : inWeek;
  const column = days.indexOf(covered[0]) + 1;
  return { fixture, column, span: days.indexOf(covered[covered.length - 1]) + 2 - column, certainty: 'date' };
}

export function buildCalendar(month: string, fixtures: ClubFixture[]): FixturesCalendar {
  const frame = calendarFrame(month);
  return {
    ...frame,
    weeks: frame.weeks.map((days) => ({
      days,
      // Les rencontres datées d'abord, les bandes « date à confirmer » ensuite : elles se
      // rangent sous les cases datées plutôt que de les repousser vers le bas.
      items: fixtures
        .map((fixture) => placeFixture(fixture, days))
        .filter((item): item is CalendarItem => item !== null)
        .sort(
          (a, b) =>
            Number(a.certainty === 'date') - Number(b.certainty === 'date') ||
            a.column - b.column ||
            (a.fixture.date ?? '').localeCompare(b.fixture.date ?? '') ||
            a.fixture.colorIndex - b.fixture.colorIndex
        )
    }))
  };
}

/** Les rencontres d'un mois pour la liste sous la grille : datées dans le mois, ou dont la semaine le touche. */
export function fixturesOfMonth(month: string, fixtures: ClubFixture[]): ClubFixture[] {
  return fixtures.filter((f) => (f.date ? f.date.slice(0, 7) === month : f.weekStart.slice(0, 7) <= month && f.weekEnd.slice(0, 7) >= month));
}

export interface FixturesWeek {
  /** Lundi de la semaine, AAAA-MM-JJ : la clé. */
  weekStart: string;
  /** « Journée 5 ». */
  journeys: string;
  /** « semaine du 07/12/26 au 13/12/26 ». */
  label: string;
  /** Datées par le capitaine ou par le comité, dans l'ordre du temps : le détail. */
  dated: ClubFixture[];
  /** Seule la semaine est sûre : en résumé, sous « Date à préciser ». */
  undated: ClubFixture[];
}

const shortDate = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(2, 4)}`;

/** « semaine du 30/11/26 au 06/12/26 ». */
export function weekLabel(weekStart: string): string {
  return `semaine du ${shortDate(weekStart)} au ${shortDate(addDays(weekStart, 6))}`;
}

/**
 * Les journées de la semaine, en tête du groupe : « Journée 5 », « Journées 2 et 5 » quand deux
 * championnats n'en sont pas au même point, ou le nom d'une journée particulière (« Barrages »).
 */
export function journeysLabel(fixtures: ClubFixture[]): string {
  const named = [...new Set(fixtures.filter((f) => f.dayLabel).map((f) => f.dayLabel!))];
  const numbers = [...new Set(fixtures.filter((f) => !f.dayLabel).map((f) => f.dayNumber))].sort((a, b) => a - b);
  const list = (items: string[]) => (items.length > 1 ? `${items.slice(0, -1).join(', ')} et ${items[items.length - 1]}` : items[0]);
  const parts = [...(numbers.length > 0 ? [`${numbers.length > 1 ? 'Journées' : 'Journée'} ${list(numbers.map(String))}`] : []), ...named];
  return parts.join(' · ');
}

/**
 * La liste groupée par semaine, la maille d'une journée d'interclubs. Une rencontre datée se
 * range dans la semaine de sa date — un report peut la faire sortir de sa semaine théorique —,
 * une rencontre sans date dans sa semaine théorique.
 */
export function groupFixturesByWeek(fixtures: ClubFixture[]): FixturesWeek[] {
  const weeks = new Map<string, FixturesWeek>();
  for (const fixture of fixtures) {
    const day = fixture.date?.slice(0, 10);
    const weekStart = day ? addDays(day, 1 - isoWeekday(day)) : fixture.weekStart;
    let week = weeks.get(weekStart);
    if (!week) {
      week = { weekStart, journeys: '', label: weekLabel(weekStart), dated: [], undated: [] };
      weeks.set(weekStart, week);
    }
    (day ? week.dated : week.undated).push(fixture);
  }
  for (const week of weeks.values()) {
    week.dated.sort((a, b) => a.date!.localeCompare(b.date!) || a.colorIndex - b.colorIndex);
    week.undated.sort((a, b) => a.colorIndex - b.colorIndex || a.slot - b.slot);
    week.journeys = journeysLabel([...week.dated, ...week.undated]);
  }
  return [...weeks.values()].sort((a, b) => a.weekStart.localeCompare(b.weekStart));
}
