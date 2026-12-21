import { describe, it, expect, beforeEach } from 'vitest';
import { setupMockDb } from '@nba/db/test-utils';
import { type Db } from '@nba/db';
import { getMyRegistration } from './handler';
import { addPlayer, EVENT, NOW, openRegistrations } from '../shared/test-fixtures';

describe('mon inscription sur le portail', () => {
  let db: Db;
  let d1: D1Database;
  let eveningId: number;

  beforeEach(async () => {
    const setup = await setupMockDb();
    db = setup.db;
    d1 = setup.mockD1 as unknown as D1Database;
    eveningId = await openRegistrations(d1);
  });

  it("montre mon inscription, mes joueurs et le total à payer sur place", async () => {
    const alice = await addPlayer(d1, eveningId, { first: 'Alice' });
    await addPlayer(d1, eveningId, { first: 'Chloé', minor: true, registrant: alice, formula: 'free_play' });
    const mine = await getMyRegistration(db, EVENT, ' ALICE@example.org', NOW);
    expect(mine.me?.firstName).toBe('Alice');
    expect(mine.added.map((p) => p.firstName)).toEqual(['Chloé']);
    expect(mine.totalCents).toBe(800 + 500);
    expect(mine.registrationState).toBe('open');
  });

  it("un adulte inscrit par un autre voit qui l'a inscrit, pas les autres joueurs", async () => {
    const alice = await addPlayer(d1, eveningId, { first: 'Alice' });
    await addPlayer(d1, eveningId, { first: 'Bruno', registrant: alice });
    await addPlayer(d1, eveningId, { first: 'Chloé', minor: true, registrant: alice });
    const mine = await getMyRegistration(db, EVENT, 'bruno@example.org', NOW);
    expect(mine.registeredBy).toEqual({ firstName: 'Alice', lastName: 'Test' });
    expect(mine.added).toEqual([]);
  });

  it("une adresse non inscrite ne voit rien", async () => {
    const mine = await getMyRegistration(db, EVENT, 'personne@example.org', NOW);
    expect(mine).toMatchObject({ me: null, added: [], totalCents: 0 });
  });
});
