import { describe, it, expect, beforeEach } from 'vitest';
import { setupMockDb } from '@nba/db/test-utils';
import { type Db } from '@nba/db';
import { createTeam } from './handler';
import { addPlayer, addTeam, EVENT, NOW, openRegistrations, teamOf } from '../shared/test-fixtures';
import { TEAM_NAMES } from '../shared/team-names';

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

  const creer = (email: string) => createTeam(db, EVENT, { eventId: EVENT.id, email, completable: true }, NOW);

  it('le créateur entre dans son équipe, qui reçoit un nom de la liste et un code de 6 caractères', async () => {
    const alice = await addPlayer(d1, eveningId, { first: 'Alice' });
    const team = await creer('alice@example.org');
    expect(TEAM_NAMES).toContain(team.name);
    expect(team.code).toMatch(/^[A-Z2-9]{6}$/);
    expect(team.members.map((m) => m.name)).toEqual(['Alice T.']);
    expect(team.incomplete).toBe(true);
    expect(await teamOf(d1, alice)).toBe(team.id);
  });

  it('ne tire jamais un nom déjà pris dans la soirée', async () => {
    // Toute la liste prise sauf un nom : c'est forcément lui qui sort.
    for (const [i, name] of TEAM_NAMES.slice(1).entries()) await addTeam(d1, eveningId, name, `CODE${String(i).padStart(2, '0')}`);
    await addPlayer(d1, eveningId, { first: 'Alice' });
    expect((await creer('alice@example.org')).name).toBe(TEAM_NAMES[0]);
  });

  it("refuse au joueur du jeu libre seul, à qui a déjà une équipe, et à une adresse non inscrite", async () => {
    await addPlayer(d1, eveningId, { first: 'Libre', formula: 'free_play' });
    const bruno = await addPlayer(d1, eveningId, { first: 'Bruno' });
    await addTeam(d1, eveningId, 'Déjà', 'AAAAAA', [bruno]);
    await expect(creer('libre@example.org')).rejects.toMatchObject({ status: 409 });
    await expect(creer('bruno@example.org')).rejects.toMatchObject({ status: 409 });
    await expect(creer('inconnu@example.org')).rejects.toMatchObject({ status: 403 });
  });

  it("un double envoi ne laisse pas d'équipe orpheline", async () => {
    await addPlayer(d1, eveningId, { first: 'Alice' });
    const results = await Promise.allSettled([creer('alice@example.org'), creer('alice@example.org')]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect((await d1.prepare('SELECT COUNT(*) AS n FROM blackminton_teams').first<{ n: number }>())?.n).toBe(1);
  });
});
