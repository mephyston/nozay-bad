import { describe, it, expect } from 'vitest';
import { formedCount, proposeFormation } from './formation';
import { strengthOf, type Lineup, type LineupPlayer, type LineupTeam } from './lineup';
import type { Level } from './schema';

let next = 1;
const joueur = (level: Level, present = true, teamId: number | null = null): LineupPlayer => {
  const id = next++;
  return { id, firstName: `J${id}`, lastName: 'X', level, isMinor: false, present, teamId, groupId: id, ownTeam: false };
};
/** Un groupe inscrit ensemble : tous rattachés au premier. */
const groupe = (players: LineupPlayer[]) => players.map((p) => ({ ...p, groupId: players[0].id }));
const equipe = (id: number, players: LineupPlayer[], completable = true): LineupTeam => {
  const here = players.filter((p) => p.present);
  return { id, name: `É${id}`, completable, captainPlayerId: null, formedByOrganizer: false, players, present: here.length, strength: strengthOf(here) };
};
const n = (level: Level, count: number) => Array.from({ length: count }, () => joueur(level));

describe('proposition de formation (RF-BLK-005)', () => {
  it("complète l'équipe trop petite, puis forme des équipes de 4 avec les autres", () => {
    const fluos = equipe(1, [joueur('intermediate', true, 1), joueur('beginner', true, 1)]);
    const f = proposeFormation({ teams: [fluos], seeking: n('beginner', 9) });
    expect(f.completions).toEqual([{ teamId: 1, playerIds: [expect.any(Number)] }]);
    expect(f.newTeams.map((t) => t.playerIds.length)).toEqual([4, 4]);
    expect(f.unplaced).toEqual([]);
  });

  it('équilibre les équipes formées : un confirmé, un intermédiaire et deux débutants chacune', () => {
    const seeking = [...n('confirmed', 2), ...n('intermediate', 2), ...n('beginner', 4)];
    const f = proposeFormation({ teams: [equipe(1, n('beginner', 4).map((p) => ({ ...p, teamId: 1 })))], seeking }, 3);
    const level = new Map(seeking.map((p) => [p.id, p.level]));
    for (const team of f.newTeams) {
      const levels = team.playerIds.map((id) => level.get(id)).sort();
      expect(levels).toEqual(['beginner', 'beginner', 'confirmed', 'intermediate']);
    }
  });

  it("ne place pas les absents, et signale l'équipe non complétable trop petite", () => {
    const ombres = equipe(1, [joueur('beginner', true, 1), joueur('beginner', true, 1)], false);
    const absent = joueur('beginner', false);
    const f = proposeFormation({ teams: [ombres], seeking: [absent, ...n('beginner', 4)] });
    expect(f.newTeams.flatMap((t) => t.playerIds)).not.toContain(absent.id);
    expect(f.completions).toEqual([]);
    expect(f.incomplete).toEqual([1]);
  });

  it("vise un nombre pair d'équipes : 5 engagées et 9 joueurs → 3 équipes de 3", () => {
    expect(formedCount(9, 5)).toBe(3);
    expect(formedCount(9, 6)).toBe(2);
    expect(formedCount(2, 3)).toBe(0);
    const teams = [1, 2, 3, 4, 5].map((id) => equipe(id, n('beginner', 4).map((p) => ({ ...p, teamId: id }))));
    const f = proposeFormation({ teams, seeking: n('beginner', 9) } satisfies Lineup);
    expect(f.newTeams.map((t) => t.playerIds.length)).toEqual([3, 3, 3]);
  });

  it('un ou deux restants complètent les plus petites équipes complétables', () => {
    const teams = [equipe(1, n('beginner', 4).map((p) => ({ ...p, teamId: 1 }))), equipe(2, n('beginner', 3).map((p) => ({ ...p, teamId: 2 })))];
    const f = proposeFormation({ teams, seeking: n('beginner', 2) });
    expect(f.newTeams).toEqual([]);
    expect(f.completions.flatMap((c) => c.playerIds)).toHaveLength(2);
    expect(f.unplaced).toEqual([]);
  });

  it('garde ensemble un groupe inscrit ensemble, pour compléter comme pour former', () => {
    const trio = groupe(n('beginner', 3));
    const duo = groupe(n('confirmed', 2));
    const petite = equipe(1, [joueur('intermediate', true, 1)]);
    const f = proposeFormation({ teams: [petite], seeking: [...n('intermediate', 4), ...trio, ...duo] }, 2);
    const equipes = [...f.completions.map((c) => c.playerIds), ...f.newTeams.map((t) => t.playerIds)];
    for (const g of [trio, duo]) {
      const avec = equipes.filter((ids) => g.some((p) => ids.includes(p.id)));
      expect(avec).toHaveLength(1);
      expect(g.every((p) => avec[0].includes(p.id))).toBe(true);
    }
    expect(f.unplaced).toEqual([]);
  });

  it("un groupe qui veut jouer seul forme son équipe, que personne ne complète", () => {
    const seuls = groupe(n('beginner', 3)).map((p) => ({ ...p, ownTeam: true }));
    const duo = groupe(n('beginner', 2)).map((p) => ({ ...p, ownTeam: true }));
    const f = proposeFormation({ teams: [], seeking: [...seuls, ...duo, ...n('confirmed', 2)] });
    expect(f.newTeams).toContainEqual({ playerIds: seuls.map((p) => p.id) });
    // Le duo, trop petit pour jouer seul, est complété avec les deux autres.
    expect(f.newTeams).toHaveLength(2);
    expect(f.newTeams.find((t) => t.playerIds.includes(duo[0].id))!.playerIds).toHaveLength(4);
  });
});
