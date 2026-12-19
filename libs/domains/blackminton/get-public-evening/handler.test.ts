import { describe, it, expect, beforeEach } from 'vitest';
import { setupMockDb } from '@nba/db/test-utils';
import { type Db } from '@nba/db';
import { getPublicEvening } from './handler';
import type { EventInfo } from '../shared/evening';

const EVENT: EventInfo = { id: 5, title: 'Soirée blackminton', startsAt: '2027-01-16T17:30', category: 'blackminton', status: 'published' };
const NOW = new Date('2027-01-05T10:00:00Z');

describe('prochaine soirée sur le portail', () => {
  let db: Db;

  beforeEach(async () => {
    ({ db } = await setupMockDb());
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
});
