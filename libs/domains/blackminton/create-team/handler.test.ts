import { describe, it, expect, beforeEach } from 'vitest';
import { setupMockDb } from '@nba/db/test-utils';
import { type Db } from '@nba/db';
import { createTeam } from './handler';
import { addPlayer, addTeam, EVENT, NOW, openRegistrations, teamOf } from '../shared/test-fixtures';

describe("création d'une équipe", () => {
  let db: Db;
  let d1: D1Database;
  let eveningId: number;

  beforeEach(async () => {
    const setup = await setupMockDb();
    db = setup.db;
    d1 = setup.mockD1 as unknown as D1Database;
    eveningId = await openRegistrations(d1);
  });

  const creer = (email: string, name: string) => createTeam(db, EVENT, { eventId: EVENT.id, email, name, completable: true }, NOW);

  it('le créateur entre dans son équipe et reçoit un code de 6 caractères', async () => {
    const alice = await addPlayer(d1, eveningId, { first: 'Alice' });
    const team = await creer('alice@example.org', '  Les Volants  Fous ');
    expect(team.name).toBe('Les Volants Fous');
    expect(team.code).toMatch(/^[A-Z2-9]{6}$/);
    expect(team.members.map((m) => m.name)).toEqual(['Alice T.']);
    expect(team.incomplete).toBe(true);
    expect(await teamOf(d1, alice)).toBe(team.id);
  });

  it('refuse un nom déjà pris, sans tenir compte des majuscules ni des accents', async () => {
    await addPlayer(d1, eveningId, { first: 'Alice' });
    await addPlayer(d1, eveningId, { first: 'Bruno' });
    await creer('alice@example.org', 'Les Éclairs');
    await expect(creer('bruno@example.org', 'les eclairs')).rejects.toMatchObject({ status: 409 });
  });

  it("refuse au joueur du jeu libre seul, à qui a déjà une équipe, et à une adresse non inscrite", async () => {
    await addPlayer(d1, eveningId, { first: 'Libre', formula: 'free_play' });
    const bruno = await addPlayer(d1, eveningId, { first: 'Bruno' });
    await addTeam(d1, eveningId, 'Déjà', 'AAAAAA', [bruno]);
    await expect(creer('libre@example.org', 'X')).rejects.toMatchObject({ status: 409 });
    await expect(creer('bruno@example.org', 'Y')).rejects.toMatchObject({ status: 409 });
    await expect(creer('inconnu@example.org', 'Z')).rejects.toMatchObject({ status: 403 });
  });

  it("un double envoi ne laisse pas d'équipe orpheline", async () => {
    await addPlayer(d1, eveningId, { first: 'Alice' });
    const results = await Promise.allSettled([creer('alice@example.org', 'Une'), creer('alice@example.org', 'Deux')]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect((await d1.prepare('SELECT COUNT(*) AS n FROM blackminton_teams').first<{ n: number }>())?.n).toBe(1);
  });
});
