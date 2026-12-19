import { describe, it, expect, beforeEach } from 'vitest';
import { setupMockDb } from '@nba/db/test-utils';
import { type Db } from '@nba/db';
import { setPlayerTeam } from './handler';
import { addPlayer, addTeam, EVENT, NOW, openRegistrations, teamOf } from '../shared/test-fixtures';

describe("rejoindre ou quitter une équipe", () => {
  let db: Db;
  let d1: D1Database;
  let eveningId: number;

  beforeEach(async () => {
    const setup = await setupMockDb();
    db = setup.db;
    d1 = setup.mockD1 as unknown as D1Database;
    eveningId = await openRegistrations(d1);
  });

  const placer = (email: string, playerId: number, code: string | null) => setPlayerTeam(db, EVENT, { eventId: EVENT.id, email, playerId, code }, NOW);
  const teamExists = async (id: number) => !!(await d1.prepare('SELECT id FROM blackminton_teams WHERE id = ?').bind(id).first());

  it('un adulte rejoint une équipe par son code, saisi sans soin', async () => {
    const alice = await addPlayer(d1, eveningId, { first: 'Alice' });
    const bruno = await addPlayer(d1, eveningId, { first: 'Bruno' });
    const team = await addTeam(d1, eveningId, 'Éclairs', 'K7MQ2P', [alice]);
    await placer('bruno@example.org', bruno, ' k7m-q2p ');
    expect(await teamOf(d1, bruno)).toBe(team);
  });

  it("un mineur ne rejoint que l'équipe de son inscripteur", async () => {
    const alice = await addPlayer(d1, eveningId, { first: 'Alice' });
    const leo = await addPlayer(d1, eveningId, { first: 'Léo', minor: true, registrant: alice });
    const autre = await addPlayer(d1, eveningId, { first: 'Autre' });
    await addTeam(d1, eveningId, 'Autres', 'BBBBBB', [autre]);
    await expect(placer('alice@example.org', leo, 'BBBBBB')).rejects.toMatchObject({ status: 404 });
    await addTeam(d1, eveningId, 'Famille', 'CCCCCC', [alice]);
    await placer('alice@example.org', leo, 'CCCCCC');
  });

  it('refuse un septième joueur', async () => {
    const ids = [];
    for (const n of ['A', 'B', 'C', 'D', 'E', 'F']) ids.push(await addPlayer(d1, eveningId, { first: n }));
    await addTeam(d1, eveningId, 'Pleine', 'DDDDDD', ids);
    const g = await addPlayer(d1, eveningId, { first: 'G' });
    await expect(placer('g@example.org', g, 'DDDDDD')).rejects.toMatchObject({ status: 409 });
  });

  it('le capitaine qui quitte perd le rôle ; une équipe sans adulte est dissoute', async () => {
    const alice = await addPlayer(d1, eveningId, { first: 'Alice' });
    const leo = await addPlayer(d1, eveningId, { first: 'Léo', minor: true, registrant: alice });
    const bruno = await addPlayer(d1, eveningId, { first: 'Bruno' });
    const team = await addTeam(d1, eveningId, 'Famille', 'EEEEEE', [alice, leo, bruno], alice);
    await placer('alice@example.org', alice, null);
    expect((await d1.prepare('SELECT captain_player_id AS c FROM blackminton_teams WHERE id = ?').bind(team).first<{ c: number | null }>())?.c).toBeNull();
    await placer('bruno@example.org', bruno, null);
    expect(await teamExists(team)).toBe(false);
    expect(await teamOf(d1, leo)).toBeNull();
  });

  it("le mineur sort avec son inscripteur, même si l'équipe garde un adulte", async () => {
    const alice = await addPlayer(d1, eveningId, { first: 'Alice' });
    const leo = await addPlayer(d1, eveningId, { first: 'Léo', minor: true, registrant: alice });
    const bruno = await addPlayer(d1, eveningId, { first: 'Bruno' });
    const team = await addTeam(d1, eveningId, 'Mixte', 'FFFFFF', [alice, leo, bruno]);
    await placer('alice@example.org', alice, null);
    expect(await teamOf(d1, leo)).toBeNull();
    expect(await teamOf(d1, bruno)).toBe(team);
  });

  it("un adulte ajouté rejoint depuis son propre accès ; un joueur déjà équipé quitte d'abord", async () => {
    const alice = await addPlayer(d1, eveningId, { first: 'Alice' });
    const bea = await addPlayer(d1, eveningId, { first: 'Béa', registrant: alice });
    await addTeam(d1, eveningId, 'Alice', 'GGGGGG', [alice]);
    await expect(placer('alice@example.org', bea, 'GGGGGG')).rejects.toMatchObject({ status: 403 });
    await addTeam(d1, eveningId, 'Autre', 'HHHHHH', []);
    await expect(placer('alice@example.org', alice, 'HHHHHH')).rejects.toMatchObject({ status: 409 });
  });
});
