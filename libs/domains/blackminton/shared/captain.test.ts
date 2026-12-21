import { describe, it, expect } from 'vitest';
import { captainFor, type LineupPlayer } from './lineup';

const p = (id: number, o: Partial<LineupPlayer> = {}): LineupPlayer => ({
  id, firstName: `J${id}`, lastName: 'Test', level: null, isMinor: false, present: true, teamId: 1, groupId: id, ownTeam: false, ...o
});

describe("capitaine désigné d'office (RF-BLK-003)", () => {
  it("choisit l'inscripteur du groupe le plus nombreux", () => {
    expect(captainFor([p(1), p(2), p(3, { groupId: 2 }), p(4, { groupId: 2 })])).toBe(2);
  });
  it("préfère un présent, n'élit jamais un mineur", () => {
    expect(captainFor([p(1, { present: false }), p(2, { groupId: 1 })])).toBe(2);
    expect(captainFor([p(1, { isMinor: true })])).toBeNull();
  });
});
