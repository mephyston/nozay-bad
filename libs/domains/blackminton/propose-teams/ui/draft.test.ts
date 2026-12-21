import { describe, it, expect } from 'vitest';
import { draftFrom, keyOf, nextNew, toInput, viewOf } from './draft';
import type { Lineup, LineupPlayer } from '../../shared/lineup';

const p = (id: number, o: Partial<LineupPlayer> = {}): LineupPlayer => ({
  id, firstName: `J${id}`, lastName: 'Test', level: 'confirmed', isMinor: false, present: true, teamId: null, groupId: id, ownTeam: false, ...o
});

const lineup: Lineup = {
  teams: [{ id: 7, name: 'Les Comètes', completable: true, captainPlayerId: null, formedByOrganizer: true, players: [p(1, { teamId: 7 })], present: 1, strength: 3 }],
  seeking: [p(2), p(3), p(4), p(5), p(6, { present: false })]
};

describe("l'aperçu de la formation (RF-BLK-005)", () => {
  const draft = draftFrom({ completions: [{ teamId: 7, playerIds: [2] }], newTeams: [{ playerIds: [3, 4, 5] }], incomplete: [], unplaced: [] });

  it('pose la proposition sur le tableau sans rien écrire', () => {
    const v = viewOf(lineup, draft);
    expect(v.teams[0].players.map((x) => x.id)).toEqual([1, 2]);
    expect(v.teams[0].present).toBe(2);
    expect(v.created).toMatchObject([{ id: -1, name: 'Nouvelle équipe 1', present: 3 }]);
    expect(v.seeking.map((x) => x.id)).toEqual([6]);
    expect(keyOf(-1)).toBe('n0');
  });

  it("rend ce qu'il faut écrire, après un déplacement à la main", () => {
    const revu = { ...draft, 5: 't7', 6: nextNew(draft) };
    expect(nextNew(draft)).toBe('n1');
    expect(toInput(revu)).toEqual({ completions: [{ teamId: 7, playerIds: [2, 5] }], newTeams: [{ playerIds: [3, 4] }, { playerIds: [6] }] });
  });

  it('sans aperçu, montre le tableau tel quel', () => {
    expect(viewOf(lineup, null).seeking).toHaveLength(5);
  });
});
