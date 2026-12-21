import { describe, it, expect, beforeEach } from 'vitest';
import { setupMockDb } from '@nba/db/test-utils';
import { type Db } from '@nba/db';
import { setTeamWish } from './handler';
import { addPlayer, EVENT, NOW, openRegistrations } from '../shared/test-fixtures';

describe('le groupe choisit de jouer seul ou d\'être complété (RF-BLK-005)', () => {
  let db: Db;
  let d1: D1Database;
  let eveningId: number;

  beforeEach(async () => {
    const setup = await setupMockDb();
    db = setup.db;
    d1 = setup.mockD1 as unknown as D1Database;
    eveningId = await openRegistrations(d1);
  });

  const voeu = async (id: number) => (await d1.prepare('SELECT team_wish AS w FROM blackminton_players WHERE id = ?').bind(id).first<{ w: string }>())?.w;

  it('qui a ouvert le groupe en décide ; un adulte inscrit par lui, non', async () => {
    const lea = await addPlayer(d1, eveningId, { first: 'Lea' });
    const tom = await addPlayer(d1, eveningId, { first: 'Tom', registrant: lea });
    expect(await voeu(lea)).toBe('open');
    await setTeamWish(db, EVENT, { eventId: 1, email: 'lea@example.org', wish: 'own' }, NOW);
    expect(await voeu(lea)).toBe('own');
    await expect(setTeamWish(db, EVENT, { eventId: 1, email: 'tom@example.org', wish: 'open' }, NOW)).rejects.toMatchObject({ status: 403 });
    expect(await voeu(tom)).toBe('open');
  });
});
