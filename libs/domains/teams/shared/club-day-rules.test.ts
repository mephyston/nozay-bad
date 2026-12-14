import { describe, it, expect } from 'vitest';
import { checkClubDay, previousCompositions, type TeamOnDay } from './club-day-rules';
import { CHAMPIONSHIP_RULES } from './championship';
import type { PlayerRanking } from './player';
import type { PlayerHistoryEntry } from './titularisation';

const masculin = CHAMPIONSHIP_RULES.icd_masculin;
const mixte = CHAMPIONSHIP_RULES.icd_mixte;
const veterans = CHAMPIONSHIP_RULES.icd_veterans;

function p(licence: string): PlayerRanking {
  return {
    licence, lastName: `N${licence}`, firstName: 'Test', gender: 'H', category: 'Senior', mutation: 'none',
    singles: 'D8', doubles: 'D8', mixed: 'D8', cpphSingles: null, cpphDoubles: null, cpphMixed: null
  };
}

function other(number: number, over: Partial<TeamOnDay> = {}): TeamOnDay {
  return {
    teamId: number * 10, number, division: 'D2', championship: 'icd_masculin', name: `NBA-${number}`,
    status: 'scheduled', filledLines: 6, expectedLines: 6, licences: [], ...over
  };
}

/** L'équipe `number` composée de `licences`, sur `filledLines` lignes sur 6. */
function check(
  number: number,
  others: TeamOnDay[],
  opts: { status?: TeamOnDay['status']; licences?: string[]; filledLines?: number; division?: string; history?: Map<string, PlayerHistoryEntry[]>; rules?: typeof masculin } = {}
) {
  const licences = opts.licences ?? [];
  return checkClubDay({
    rules: opts.rules ?? masculin,
    team: { id: number * 10, number, division: opts.division ?? 'D2', name: `NBA-${number}`, status: opts.status ?? 'scheduled' },
    players: new Map(licences.map((l) => [l, p(l)])),
    filledLines: opts.filledLines ?? 6,
    expectedLines: 6,
    others,
    history: opts.history ?? new Map()
  });
}

/** Les joueurs de l'équipe `teamNumber` à sa journée précédente. */
function lastWeek(teamNumber: number, licences: string[]): Map<string, PlayerHistoryEntry[]> {
  return new Map(licences.map((l) => [l, [{ championship: 'icd_masculin', teamId: teamNumber * 10, teamNumber, weekStart: '2026-12-07' }]]));
}

const codes = (issues: { code: string }[]) => issues.map((i) => i.code);

describe('W10 — équipe incomplète au-dessus d’une équipe complète (art. 7.4.3)', () => {
  it('avertit l’équipe incomplète quand une équipe en dessous est complète', () => {
    const issues = check(6, [other(7)], { filledLines: 5 });
    expect(codes(issues)).toEqual(['W10']);
    expect(issues[0].message).toContain('NBA-7');
  });

  it('avertit l’équipe du dessous, qui perdrait sa rencontre', () => {
    expect(codes(check(7, [other(6, { filledLines: 5 })]))).toEqual(['W10']);
  });

  it('se tait si les deux sont incomplètes, ou si l’équipe du dessus n’a encore rien saisi', () => {
    expect(check(6, [other(7, { filledLines: 4 })], { filledLines: 5 })).toEqual([]);
    expect(check(7, [other(6, { filledLines: 0 })])).toEqual([]);
  });

  it('masculin : une équipe de D4 complète n’oblige pas une équipe de D1-D3', () => {
    expect(check(6, [other(7, { division: 'D4' })], { filledLines: 5, division: 'D3' })).toEqual([]);
  });

  it('masculin : une seconde équipe de D1 complète n’oblige pas la première (D2 et D3 seulement)', () => {
    expect(check(1, [other(2, { division: 'D1' })], { filledLines: 5, division: 'D1' })).toEqual([]);
  });

  it('mixte : toutes les équipes du dessous comptent', () => {
    const o = other(4, { championship: 'icd_mixte', division: 'D5', expectedLines: 7, filledLines: 7 });
    expect(codes(checkClubDay({
      rules: mixte, team: { id: 30, number: 3, division: 'D1', name: 'NBA-3', status: 'scheduled' as const }, players: new Map(),
      filledLines: 6, expectedLines: 8, others: [o], history: new Map()
    }))).toEqual(['W10']);
  });

  it('ne juge pas une équipe forfait ou au repos, ni une équipe à division inconnue', () => {
    expect(check(6, [other(7)], { filledLines: 5, status: 'forfeit' })).toEqual([]);
    expect(check(6, [other(7, { expectedLines: 0, filledLines: 0 })], { filledLines: 5 })).toEqual([]);
  });

  it('ne mêle pas les championnats', () => {
    expect(check(6, [other(7, { championship: 'icd_mixte' })], { filledLines: 5 })).toEqual([]);
  });
});

describe('W11 — équipe forfait (art. 7.3.3)', () => {
  it('interdit les joueurs de sa journée précédente, quel que soit le championnat', () => {
    const forfeit = other(3, { championship: 'icd_mixte', status: 'forfeit', filledLines: 0 });
    const history = new Map([['a', [{ championship: 'icd_mixte', teamId: 30, teamNumber: 3, weekStart: '2026-12-07' }]]]);
    const issues = check(7, [forfeit], { licences: ['a', 'b'], history });

    expect(codes(issues)).toEqual(['W11']);
    expect(issues[0].licence).toBe('a');
  });

  it('fait perdre toutes les équipes inférieures du même championnat', () => {
    expect(codes(check(7, [other(5, { status: 'forfeit', filledLines: 0 })]))).toEqual(['W11']);
  });

  it('ne touche pas les équipes du dessus', () => {
    expect(check(5, [other(7, { status: 'forfeit', filledLines: 0 })])).toEqual([]);
  });

  it('masculin : un forfait en D1-D3 n’atteint pas la D4, ni l’inverse', () => {
    expect(check(8, [other(5, { status: 'forfeit', filledLines: 0, division: 'D3' })], { division: 'D4' })).toEqual([]);
    expect(check(6, [other(5, { status: 'forfeit', filledLines: 0, division: 'D4' })], { division: 'D3' })).toEqual([]);
  });
});

describe('W12 — équipe au repos (art. 6.3.10)', () => {
  const rest = other(6, { status: 'bye', filledLines: 0 });

  it('aucun membre ne descend', () => {
    const issues = check(7, [rest], { licences: ['a'], history: lastWeek(6, ['a']) });
    expect(codes(issues)).toEqual(['W12']);
    expect(issues[0].licence).toBe('a');
  });

  it('un seul membre peut monter', () => {
    expect(check(5, [rest], { licences: ['a'], history: lastWeek(6, ['a', 'b']) })).toEqual([]);
  });

  it('deux qui montent, même dans deux équipes différentes, c’est un de trop', () => {
    const issues = check(5, [rest, other(4, { licences: ['b'] })], { licences: ['a'], history: lastWeek(6, ['a', 'b']) });
    expect(codes(issues)).toEqual(['W12']);
  });
});

it('ne s’applique ni aux vétérans ni au régional', () => {
  const ctx = {
    team: { id: 20, number: 2, division: 'D1', name: 'NBA-2', status: 'scheduled' as const }, players: new Map(), filledLines: 3,
    expectedLines: 9, history: new Map(), others: [other(3, { championship: 'icd_veterans', status: 'forfeit' })]
  };
  expect(checkClubDay({ ...ctx, rules: veterans })).toEqual([]);
  expect(checkClubDay({ ...ctx, rules: CHAMPIONSHIP_RULES.icr_seniors })).toEqual([]);
});

it('previousCompositions retient la dernière journée de chaque équipe', () => {
  const history = new Map<string, PlayerHistoryEntry[]>([
    ['a', [{ championship: 'icd_masculin', teamId: 60, teamNumber: 6, weekStart: '2026-11-30' }]],
    ['b', [{ championship: 'icd_masculin', teamId: 60, teamNumber: 6, weekStart: '2026-12-07' }]]
  ]);
  expect([...previousCompositions(history).get(60)!]).toEqual(['b']);
});
