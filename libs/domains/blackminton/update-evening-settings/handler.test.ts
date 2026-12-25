import { describe, it, expect, beforeEach } from 'vitest';
import { setupMockDb } from '@nba/db/test-utils';
import { type Db } from '@nba/db';
import { updateEveningSettings } from './handler';
import type { EventInfo } from '../shared/evening';

const EVENT: EventInfo = { id: 7, title: 'Soirée blackminton', startsAt: '2027-01-16T17:30', category: 'blackminton', status: 'published' };
const NOW = new Date('2027-01-05T10:00:00Z');

describe('réglages de la soirée', () => {
  let db: Db;

  beforeEach(async () => {
    ({ db } = await setupMockDb());
  });

  it('enregistre les tarifs et ouvre les inscriptions', async () => {
    const evening = await updateEveningSettings(db, EVENT, { bothPriceCents: 900, registrationOpensAt: '2027-01-02T00:00' }, NOW);
    expect(evening.bothPriceCents).toBe(900);
    expect(evening.tournamentPriceCents).toBe(500);
    expect(evening.registrationState).toBe('open');
  });

  it('remet la clôture par défaut quand on la vide', async () => {
    await updateEveningSettings(db, EVENT, { registrationClosesAt: '2027-01-10T20:00' }, NOW);
    const evening = await updateEveningSettings(db, EVENT, { registrationClosesAt: null }, NOW);
    expect(evening.effectiveClosesAt).toBe('2027-01-15T23:59');
  });

  it('refuse un tournoi qui finit avant de commencer', async () => {
    await expect(updateEveningSettings(db, EVENT, { tournamentEndsAt: '19:00' }, NOW)).rejects.toMatchObject({ status: 400 });
  });

  it('refuse une clôture avant l’ouverture', async () => {
    await expect(
      updateEveningSettings(db, EVENT, { registrationOpensAt: '2027-01-10T00:00', registrationClosesAt: '2027-01-09T00:00' }, NOW)
    ).rejects.toMatchObject({ status: 400 });
  });

  it('nettoie le règlement saisi en texte riche', async () => {
    const evening = await updateEveningSettings(db, EVENT, { rulesHtml: '<p>Matchs en 21 points</p><script>alert(1)</script>' }, NOW);
    expect(evening.rulesHtml).toContain('Matchs en 21 points');
    expect(evening.rulesHtml).not.toContain('script');
  });

  it("enregistre l'adresse de l'organisateur, et la vide sur demande", async () => {
    expect((await updateEveningSettings(db, EVENT, { contactEmail: 'orga@example.org' }, NOW)).contactEmail).toBe('orga@example.org');
    expect((await updateEveningSettings(db, EVENT, { contactEmail: null }, NOW)).contactEmail).toBeNull();
  });
});
