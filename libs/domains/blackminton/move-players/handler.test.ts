import { describe, it, expect, beforeEach } from 'vitest';
import { setupMockDb } from '@nba/db/test-utils';
import { type Db } from '@nba/db';
import { movePlayers } from './handler';
import { addPlayer, addTeam, EVENT, NOW, openRegistrations, teamOf } from '../shared/test-fixtures';
import { TEAM_NAMES } from '../shared/team-names';

describe("l'organisateur glisse un joueur ou un groupe d'une équipe à l'autre (RF-BLK-005)", () => {
  let db: Db;
  let d1: D1Database;
  let eveningId: number;
  let suivant = 0;

  beforeEach(async () => {
    const setup = await setupMockDb();
    db = setup.db;
    d1 = setup.mockD1 as unknown as D1Database;
    eveningId = await openRegistrations(d1);
  });

  const joueur = (registrant?: number) => addPlayer(d1, eveningId, { first: `M${suivant++}`, formula: 'tournament', registrant });

  it("déplace tout un groupe dans une équipe, et l'ancienne perd son capitaine parti", async () => {
    const lead = await joueur();
    const amie = await joueur(lead);
    const reste = await joueur();
    const depart = await addTeam(d1, eveningId, 'Les Comètes', 'AAAAAA', [lead, amie, reste], lead);
    const arrivee = await addTeam(d1, eveningId, 'Les Zèbres', 'BBBBBB', [await joueur()]);
    const out = await movePlayers(db, EVENT, { playerIds: [lead, amie], teamId: arrivee }, NOW);
    expect(out).toEqual({ teamId: arrivee, teamName: 'Les Zèbres', moved: 2 });
    expect([await teamOf(d1, lead), await teamOf(d1, amie), await teamOf(d1, reste)]).toEqual([arrivee, arrivee, depart]);
    const cap = await d1.prepare('SELECT captain_player_id AS c FROM blackminton_teams WHERE id = ?').bind(depart).first<{ c: number | null }>();
    expect(cap?.c).toBeNull();
  });

  it('refuse un groupe qui ferait dépasser 6 joueurs : personne ne bouge', async () => {
    const lead = await joueur();
    const groupe = [lead, await joueur(lead), await joueur(lead)];
    const pleine = await addTeam(d1, eveningId, 'Les Zèbres', 'BBBBBB', [await joueur(), await joueur(), await joueur(), await joueur()]);
    await expect(movePlayers(db, EVENT, { playerIds: groupe, teamId: pleine }, NOW)).rejects.toMatchObject({ status: 409 });
    for (const id of groupe) expect(await teamOf(d1, id)).toBeNull();
  });

  it("forme une équipe nouvelle au nom tiré, et dissout l'ancienne restée sans adulte", async () => {
    const seul = await joueur();
    const ancienne = await addTeam(d1, eveningId, 'Les Comètes', 'AAAAAA', [seul]);
    const out = await movePlayers(db, EVENT, { playerIds: [seul], teamId: null, newTeam: true }, NOW);
    expect(TEAM_NAMES).toContain(out.teamName);
    expect(await teamOf(d1, seul)).toBe(out.teamId);
    expect(await d1.prepare('SELECT id FROM blackminton_teams WHERE id = ?').bind(ancienne).first()).toBeNull();
  });

  it("remet en recherche d'équipe, et refuse un joueur du jeu libre seul", async () => {
    const lead = await joueur();
    const equipe = await addTeam(d1, eveningId, 'Les Comètes', 'AAAAAA', [lead, await joueur()]);
    await movePlayers(db, EVENT, { playerIds: [lead], teamId: null }, NOW);
    expect(await teamOf(d1, lead)).toBeNull();
    const libre = await addPlayer(d1, eveningId, { first: 'Libre', formula: 'free_play' });
    await expect(movePlayers(db, EVENT, { playerIds: [libre], teamId: equipe }, NOW)).rejects.toMatchObject({ status: 409 });
  });
});
