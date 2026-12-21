import { describe, it, expect, beforeEach } from 'vitest';
import { setupMockDb } from '@nba/db/test-utils';
import { type Db } from '@nba/db';
import { applyFormation } from './handler';
import { addPlayer, addTeam, EVENT, NOW, openRegistrations, teamOf } from '../shared/test-fixtures';
import { TEAM_NAMES } from '../shared/team-names';

describe("l'organisateur applique la formation (RF-BLK-005)", () => {
  let db: Db;
  let d1: D1Database;
  let eveningId: number;

  beforeEach(async () => {
    const setup = await setupMockDb();
    db = setup.db;
    d1 = setup.mockD1 as unknown as D1Database;
    eveningId = await openRegistrations(d1);
  });

  let suivant = 0;
  const joueurs = async (n: number) => {
    const ids: number[] = [];
    for (let i = 0; i < n; i++) ids.push(await addPlayer(d1, eveningId, { first: `J${suivant++}`, formula: 'tournament' }));
    return ids;
  };

  it('complète une équipe et en crée une, au nom tiré dans la liste', async () => {
    const [alice, ...libres] = await joueurs(5);
    const cometes = await addTeam(d1, eveningId, 'Les Comètes', 'AAAAAA', [alice]);
    const out = await applyFormation(db, EVENT, { completions: [{ teamId: cometes, playerIds: [libres[0]] }], newTeams: [{ playerIds: libres.slice(1) }] }, NOW);
    expect(out.placed).toBe(4);
    expect(TEAM_NAMES).toContain(out.teams[0]);
    expect(await teamOf(d1, libres[0])).toBe(cometes);
    const formee = await d1.prepare('SELECT id, completable, formed_by_organizer AS f FROM blackminton_teams WHERE name = ?').bind(out.teams[0]).first<{ id: number; completable: number; f: number }>();
    expect(formee).toMatchObject({ completable: 1, f: 1 });
    expect(await teamOf(d1, libres[3])).toBe(formee!.id);
  });

  it('refuse un joueur qui a déjà une équipe, sans rien écrire', async () => {
    const [alice, bruno] = await joueurs(2);
    await addTeam(d1, eveningId, 'Les Comètes', 'AAAAAA', [alice]);
    await expect(applyFormation(db, EVENT, { completions: [], newTeams: [{ playerIds: [alice, bruno] }] }, NOW)).rejects.toMatchObject({ status: 409 });
    expect(await teamOf(d1, bruno)).toBeNull();
  });

  it('refuse de dépasser 6 joueurs, et refuse une fois le tournoi lancé', async () => {
    const membres = await joueurs(6);
    const pleine = await addTeam(d1, eveningId, 'Les Pleins', 'AAAAAA', membres);
    const [lea] = await joueurs(1);
    await expect(applyFormation(db, EVENT, { completions: [{ teamId: pleine, playerIds: [lea] }], newTeams: [] }, NOW)).rejects.toMatchObject({ status: 409 });
    await d1.prepare("INSERT INTO blackminton_tournaments (evening_id, rounds, draw_token, launched_by, launched_at) VALUES (?, 3, 'x', 't', 0)").bind(eveningId).run();
    await expect(applyFormation(db, EVENT, { completions: [], newTeams: [{ playerIds: [lea] }] }, NOW)).rejects.toThrow(/lancé/);
  });

  it("désigne d'office le capitaine : l'inscripteur du groupe, et jamais par-dessus celui de l'organisateur", async () => {
    const lea = await addPlayer(d1, eveningId, { first: `L${suivant++}`, formula: 'tournament' });
    const enfant = await addPlayer(d1, eveningId, { first: `E${suivant++}`, formula: 'tournament', registrant: lea, minor: true });
    const [seul, alice, bruno] = await joueurs(3);
    const cometes = await addTeam(d1, eveningId, 'Les Comètes', 'AAAAAA', [alice], alice);
    const sans = await addTeam(d1, eveningId, 'Les Sans', 'BBBBBB', []);
    await applyFormation(db, EVENT, { completions: [{ teamId: cometes, playerIds: [bruno] }, { teamId: sans, playerIds: [enfant] }], newTeams: [{ playerIds: [seul, lea] }] }, NOW);
    const capitaine = async (id: number) => (await d1.prepare('SELECT captain_player_id AS c FROM blackminton_teams WHERE id = ?').bind(id).first<{ c: number | null }>())?.c;
    expect(await capitaine(cometes)).toBe(alice);
    expect(await capitaine((await teamOf(d1, lea))!)).toBe(lea);
    // Un mineur seul n'est jamais capitaine.
    expect(await capitaine(sans)).toBeNull();
  });

  it("l'équipe d'un groupe qui veut jouer seul n'est pas complétable", async () => {
    const lea = await addPlayer(d1, eveningId, { first: `L${suivant++}`, formula: 'tournament' });
    const groupe = [lea, ...(await Promise.all([1, 2].map(() => addPlayer(d1, eveningId, { first: `G${suivant++}`, formula: 'tournament', registrant: lea }))))];
    await d1.prepare("UPDATE blackminton_players SET team_wish = 'own' WHERE id = ?").bind(lea).run();
    const [autre, ...libres] = await joueurs(3);
    await applyFormation(db, EVENT, { completions: [], newTeams: [{ playerIds: groupe }, { playerIds: [autre, ...libres] }] }, NOW);
    const completable = async (id: number) => (await d1.prepare('SELECT completable AS c FROM blackminton_teams WHERE id = ?').bind(await teamOf(d1, id)).first<{ c: number }>())?.c;
    expect(await completable(lea)).toBe(0);
    expect(await completable(autre)).toBe(1);
  });
});
