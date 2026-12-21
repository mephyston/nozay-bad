import { describe, it, expect } from 'vitest';
import { drawTeamName, TEAM_NAMES } from './team-names';
import { TEAM_NAME_MAX, teamNameKey } from './teams';

describe('noms d\'équipe tirés au sort', () => {
  it('chaque nom de la liste tient dans la limite, sans doublon', () => {
    for (const n of TEAM_NAMES) expect(n.length, n).toBeLessThanOrEqual(TEAM_NAME_MAX);
    expect(new Set(TEAM_NAMES.map(teamNameKey)).size).toBe(TEAM_NAMES.length);
  });

  it("écarte les noms pris et le nom actuel de l'équipe", () => {
    const pris = new Set(TEAM_NAMES.slice(2).map(teamNameKey));
    expect(drawTeamName(pris, TEAM_NAMES[0])).toBe(TEAM_NAMES[1]);
  });

  it('liste épuisée : un numéro départage, sans jamais reprendre un nom pris', () => {
    const pris = new Set(TEAM_NAMES.map(teamNameKey));
    const nom = drawTeamName(pris, undefined, () => 0);
    expect(nom).toBe(`${TEAM_NAMES[0]} 2`);
    expect(nom.length).toBeLessThanOrEqual(TEAM_NAME_MAX);
  });
});
