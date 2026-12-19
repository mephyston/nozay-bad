import { describe, it, expect, beforeEach } from 'vitest';
import { setupMockDb } from '@nba/db/test-utils';
import { type Db } from '@nba/db';
import { getEvening } from './handler';
import type { EventInfo } from '../shared/evening';

const EVENT: EventInfo = { id: 42, title: 'Soirée blackminton', startsAt: '2027-01-16T17:30', category: 'blackminton', status: 'published' };
const NOW = new Date('2027-01-05T10:00:00Z');

describe('soirée d’un rendez-vous de l’agenda', () => {
  let db: Db;

  beforeEach(async () => {
    ({ db } = await setupMockDb());
  });

  it('crée la soirée avec les réglages par défaut à la première ouverture', async () => {
    const evening = await getEvening(db, EVENT, NOW);
    expect(evening.eventId).toBe(42);
    expect([evening.freePlayPriceCents, evening.tournamentPriceCents, evening.bothPriceCents]).toEqual([500, 500, 800]);
    expect([evening.tournamentStartsAt, evening.tournamentEndsAt, evening.onsiteLimitAt]).toEqual(['20:00', '22:30', '19:45']);
    expect([evening.courts, evening.matchMinutes]).toEqual([7, 12]);
    expect(evening.effectiveClosesAt).toBe('2027-01-15T23:59');
    expect(evening.registrationState).toBe('not_open');
  });

  it('rend la même soirée aux ouvertures suivantes', async () => {
    const first = await getEvening(db, EVENT, NOW);
    const second = await getEvening(db, EVENT, NOW);
    expect(second.id).toBe(first.id);
  });

  it('refuse un rendez-vous d’une autre catégorie', async () => {
    await expect(getEvening(db, { ...EVENT, category: 'stage' }, NOW)).rejects.toMatchObject({ status: 400 });
  });

  it('répond 404 pour un rendez-vous introuvable', async () => {
    await expect(getEvening(db, null, NOW)).rejects.toMatchObject({ status: 404 });
  });
});
