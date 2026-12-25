import { describe, it, expect, beforeEach } from 'vitest';
import { setupMockDb } from '@nba/db/test-utils';
import { type Db } from '@nba/db';
import { getPublicEvening } from './handler';
import type { EventInfo } from '../shared/evening';
import { EVENT as FIXTURE_EVENT, addPlayer, openRegistrations } from '../shared/test-fixtures';

const EVENT: EventInfo = { id: 5, title: 'Soirée blackminton', startsAt: '2027-01-16T17:30', category: 'blackminton', status: 'published' };
const NOW = new Date('2027-01-05T10:00:00Z');

describe('prochaine soirée sur le portail', () => {
  let db: Db;
  let d1: D1Database;

  beforeEach(async () => {
    const mock = await setupMockDb();
    db = mock.db;
    d1 = mock.mockD1 as unknown as D1Database;
  });

  it('montre tarifs, horaires et état des inscriptions, sans rien de la compta', async () => {
    const evening = await getPublicEvening(db, EVENT, NOW);
    expect(evening).toMatchObject({
      eventId: 5,
      title: 'Soirée blackminton',
      prices: { freePlay: 500, tournament: 500, both: 800 },
      tournament: { startsAt: '20:00', endsAt: '22:30' },
      registrationClosesAt: '2027-01-15T23:59',
      registrationState: 'not_open'
    });
    expect(evening).not.toHaveProperty('revenueCategoryId');
  });

  it("n'annonce rien sans soirée publiée à venir", async () => {
    expect(await getPublicEvening(db, null, NOW)).toBeNull();
    expect(await getPublicEvening(db, { ...EVENT, status: 'draft' }, NOW)).toBeNull();
  });

  it('donne le lieu de l’agenda', async () => {
    expect((await getPublicEvening(db, { ...EVENT, venue: 'Gymnase des Pins' }, NOW))?.venue).toBe('Gymnase des Pins');
    expect((await getPublicEvening(db, EVENT, NOW))?.venue).toBeNull();
  });

  it("n'a pas d'adresse d'organisateur tant qu'elle n'est pas réglée", async () => {
    expect((await getPublicEvening(db, EVENT, NOW))?.contactEmail).toBeNull();
  });

  it("ne dit le nombre d'inscrits qu'à partir de 20", async () => {
    const eveningId = await openRegistrations(d1);
    const event = { ...EVENT, ...FIXTURE_EVENT, status: 'published' as const };
    for (let i = 0; i < 19; i++) await addPlayer(d1, eveningId, { first: `J${i}` });
    expect((await getPublicEvening(db, event, NOW))?.playersCount).toBeNull();
    await addPlayer(d1, eveningId, { first: 'J19' });
    expect((await getPublicEvening(db, event, NOW))?.playersCount).toBe(20);
  });
});
