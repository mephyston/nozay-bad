import { describe, it, expect } from 'vitest';
import { checkTitularisation, findHistoryGaps, type PlayerHistoryEntry } from './titularisation';
import { CHAMPIONSHIP_RULES } from './championship';
import type { PlayerRanking } from './player';

const masculin = CHAMPIONSHIP_RULES.icd_masculin;
const mixte = CHAMPIONSHIP_RULES.icd_mixte;
const veterans = CHAMPIONSHIP_RULES.icd_veterans;

const joueur: PlayerRanking = {
  licence: 'b1', lastName: 'DUPONT', firstName: 'Jean', gender: 'H', category: 'Senior', mutation: 'none',
  singles: 'D8', doubles: 'D8', mixed: 'D8', cpphSingles: null, cpphDoubles: null, cpphMixed: null
};

/** `count` rencontres de l'équipe `teamNumber`, une par semaine. */
function played(championship: string, teamNumber: number, count: number, from = 1): PlayerHistoryEntry[] {
  return Array.from({ length: count }, (_, i) => ({
    championship, teamId: teamNumber * 10, teamNumber, weekStart: `2026-10-${String(from + i).padStart(2, '0')}`
  }));
}

function codes(rules = masculin, teamNumber: number, history: PlayerHistoryEntry[]) {
  return checkTitularisation({
    rules, teamNumber, players: new Map([[joueur.licence, joueur]]), history: new Map([[joueur.licence, history]])
  }).map((i) => i.code);
}

describe('W5 — titularisation des départementaux (art. 6.3.2)', () => {
  // « Si un joueur joue 3 rencontres pour l'équipe 1 de son club puis descend en équipe 2,
  //   dès son premier match en équipe 2 il ne pourra plus jouer pour l'équipe 3. »
  it("l'exemple du règlement : 3 en équipe 1 laissent jouer en équipe 2", () => {
    expect(codes(masculin, 2, played('icd_masculin', 1, 3))).not.toContain('W5');
  });

  it("l'exemple du règlement : 3 en équipe 1 puis 1 en équipe 2 ferment l'équipe 3", () => {
    const history = [...played('icd_masculin', 1, 3), ...played('icd_masculin', 2, 1, 10)];
    expect(codes(masculin, 3, history)).toContain('W5');
  });

  it('cumule les équipes du dessus : 2 en équipe 5 et 2 en équipe 6 ferment la 7', () => {
    const history = [...played('icd_masculin', 5, 2), ...played('icd_masculin', 6, 2, 10)];
    const [issue] = checkTitularisation({
      rules: masculin, teamNumber: 7, players: new Map([[joueur.licence, joueur]]), history: new Map([[joueur.licence, history]])
    });

    expect(issue.code).toBe('W5');
    expect(issue.message).toContain('4 rencontres');
    expect(issue.message).toContain('équipe 5 : 2, équipe 6 : 2');
  });

  it("ne compte pas les rencontres de l'équipe composée ni celles du dessous", () => {
    const history = [...played('icd_masculin', 7, 5), ...played('icd_masculin', 8, 5, 10)];
    expect(codes(masculin, 7, history)).not.toContain('W5');
  });

  it("« le même championnat » : le mixte ne compte pas pour le masculin, et inversement", () => {
    expect(codes(masculin, 7, played('icd_mixte', 2, 6))).not.toContain('W5');
    expect(codes(mixte, 5, played('icd_masculin', 6, 6))).not.toContain('W5');
  });

  it('même règle en mixte', () => {
    expect(codes(mixte, 5, [...played('icd_mixte', 3, 2), ...played('icd_mixte', 4, 2, 10)])).toContain('W5');
  });

  it("vétérans : aucun contrôle, leur règlement n'a pas de titularisation", () => {
    expect(codes(veterans, 2, played('icd_veterans', 1, 10))).not.toContain('W5');
    const issues = checkTitularisation({
      rules: veterans, teamNumber: 2, players: new Map(), history: new Map(),
      gaps: [{ teamNumber: 1, teamName: 'NBA-1', days: [1, 2] }]
    });
    expect(issues).toEqual([]);
  });
});

describe('W9 — plus de deux rencontres de régional ferment le départemental (art. 6.1.7)', () => {
  it('se tait à deux rencontres, soit une journée de régional', () => {
    expect(codes(masculin, 7, played('icr_seniors', 1, 2))).not.toContain('W9');
  });

  it('signale à la troisième', () => {
    expect(codes(masculin, 7, played('icr_seniors', 1, 3))).toContain('W9');
    expect(codes(mixte, 3, played('icr_seniors', 1, 3))).toContain('W9');
  });

  it("ne s'applique pas aux vétérans : leur règlement n'en dit rien", () => {
    expect(codes(veterans, 1, played('icr_seniors', 1, 6))).not.toContain('W9');
  });
});

describe('W8 — historique incomplet', () => {
  it('nomme les équipes du dessus et leurs journées sans composition', () => {
    const issues = checkTitularisation({
      rules: masculin, teamNumber: 7, players: new Map(), history: new Map(),
      gaps: [{ teamNumber: 6, teamName: 'NBA-6', days: [1, 2] }]
    });

    expect(issues).toHaveLength(1);
    expect(issues[0].code).toBe('W8');
    expect(issues[0].message).toContain('NBA-6 (J1, J2)');
  });

  it('se tait sans trou', () => {
    expect(checkTitularisation({ rules: masculin, teamNumber: 7, players: new Map(), history: new Map(), gaps: [] })).toEqual([]);
  });
});

describe('findHistoryGaps', () => {
  const upper = [{ id: 60, number: 6, name: 'NBA-6' }];

  it("une équipe sans aucune rencontre enregistrée n'a aucune journée connue", () => {
    expect(findHistoryGaps(upper, [1, 2, 3], [])).toEqual([{ teamNumber: 6, teamName: 'NBA-6', days: [1, 2, 3] }]);
  });

  it('une journée exempte ou forfait est connue ; une rencontre sans composition ne l’est pas', () => {
    const gaps = findHistoryGaps(upper, [1, 2, 3, 4], [
      { teamId: 60, dayNumber: 1, status: 'scheduled', hasLineup: true },
      { teamId: 60, dayNumber: 2, status: 'bye', hasLineup: false },
      { teamId: 60, dayNumber: 3, status: 'forfeit', hasLineup: false },
      { teamId: 60, dayNumber: 4, status: 'scheduled', hasLineup: false }
    ]);

    expect(gaps).toEqual([{ teamNumber: 6, teamName: 'NBA-6', days: [4] }]);
  });

  it("n'emporte pas les rencontres d'une autre équipe", () => {
    const gaps = findHistoryGaps(upper, [1], [{ teamId: 70, dayNumber: 1, status: 'scheduled', hasLineup: true }]);
    expect(gaps[0].days).toEqual([1]);
  });
});
