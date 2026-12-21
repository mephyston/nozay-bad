import { describe, it, expect, beforeEach } from 'vitest';
import { setupMockDb } from '@nba/db/test-utils';
import { type Db } from '@nba/db';
import { createEvent } from '../create-event/handler';
import { updateEvent } from './handler';

describe('modification d’un événement', () => {
  let db: Db;

  beforeEach(async () => {
    ({ db } = await setupMockDb());
  });

  // RF-BLK-001 : la soirée blackminton prend ses inscriptions sur son portail.
  it('coupe l’inscription des adhérents d’une soirée blackminton', async () => {
    const created = await createEvent(db, { title: 'Soirée blackminton', startsAt: '2027-01-16T17:30', category: 'blackminton' });
    const updated = await updateEvent(db, { eventId: created.id, status: 'published', registration: 'open' });
    expect(updated.registration).toBe('none');
  });

  it('la coupe aussi quand un rendez-vous passe dans la catégorie', async () => {
    const created = await createEvent(db, { title: 'Soirée', startsAt: '2027-01-16T17:30', category: 'vie_du_club' });
    await updateEvent(db, { eventId: created.id, registration: 'open' });
    const updated = await updateEvent(db, { eventId: created.id, category: 'blackminton' });
    expect(updated.registration).toBe('none');
  });

  it('laisse les autres catégories ouvrir leurs inscriptions', async () => {
    const created = await createEvent(db, { title: 'Stage', startsAt: '2027-01-16T10:00', category: 'stage' });
    const updated = await updateEvent(db, { eventId: created.id, registration: 'open' });
    expect(updated.registration).toBe('open');
  });
});
