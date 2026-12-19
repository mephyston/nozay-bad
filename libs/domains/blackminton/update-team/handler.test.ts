import { describe, it, expect, beforeEach } from 'vitest';
import { setupMockDb } from '@nba/db/test-utils';
import { type Db } from '@nba/db';
import { updateTeam } from './handler';
import { addPlayer, addTeam, EVENT, NOW, openRegistrations } from '../shared/test-fixtures';

describe("gestion d'une équipe", () => {
  let db: Db;
  let d1: D1Database;
  let eveningId: number;

  beforeEach(async () => {
    const setup = await setupMockDb();
    db = setup.db;
    d1 = setup.mockD1 as unknown as D1Database;
    eveningId = await openRegistrations(d1);
  });

  const gerer = (email: string, teamId: number, changes: Record<string, unknown>) => updateTeam(db, EVENT, { eventId: EVENT.id, email, teamId, ...changes }, NOW);

  it('tout adulte de l\'équipe la renomme ; un capitaine au plus', async () => {
    const alice = await addPlayer(d1, eveningId, { first: 'Alice' });
    const bruno = await addPlayer(d1, eveningId, { first: 'Bruno' });
    const team = await addTeam(d1, eveningId, 'Éclairs', 'K7MQ2P', [alice, bruno]);
    expect((await gerer('bruno@example.org', team, { name: 'Tonnerre', completable: true })).name).toBe('Tonnerre');
    const view = await gerer('alice@example.org', team, { captain: 'take' });
    expect(view.members.find((m) => m.isCaptain)?.name).toBe('Alice T.');
    await expect(gerer('bruno@example.org', team, { captain: 'take' })).rejects.toMatchObject({ status: 409 });
    expect((await gerer('alice@example.org', team, { captain: 'drop' })).members.some((m) => m.isCaptain)).toBe(false);
  });

  it("un joueur hors de l'équipe ne la gère pas, et n'apprend pas qu'elle existe", async () => {
    const alice = await addPlayer(d1, eveningId, { first: 'Alice' });
    await addPlayer(d1, eveningId, { first: 'Dan' });
    const team = await addTeam(d1, eveningId, 'Éclairs', 'K7MQ2P', [alice]);
    await expect(gerer('dan@example.org', team, { name: 'Volé' })).rejects.toMatchObject({ status: 404 });
  });
});
