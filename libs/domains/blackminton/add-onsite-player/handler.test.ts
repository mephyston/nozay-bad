import { describe, it, expect, beforeEach } from 'vitest';
import { setupMockDb } from '@nba/db/test-utils';
import { type Db } from '@nba/db';
import { addOnsitePlayer, type AddOnsitePlayerInput } from './handler';
import { addPlayer, addTeam, EVENT, openRegistrations, teamOf } from '../shared/test-fixtures';

/** Le jour de la soirée, heure de Paris (UTC+1 en janvier). */
const A_19H30 = new Date('2027-01-16T18:30:00Z');
const A_20H05 = new Date('2027-01-16T19:05:00Z');

describe("inscription sur place par l'organisateur", () => {
  let db: Db;
  let d1: D1Database;
  let eveningId: number;

  beforeEach(async () => {
    const setup = await setupMockDb();
    db = setup.db;
    d1 = setup.mockD1 as unknown as D1Database;
    eveningId = await openRegistrations(d1);
  });

  const arrivant = (o: Partial<AddOnsitePlayerInput> = {}): AddOnsitePlayerInput =>
    ({ firstName: 'Paul', lastName: 'Martin', formula: 'tournament', level: 'beginner', isMinor: false, email: 'paul@example.org', ...o });

  it('à 19h30, un arrivant au tournoi est inscrit en recherche d\'équipe, marqué sur place', async () => {
    const out = await addOnsitePlayer(db, EVENT, arrivant(), A_19H30);
    expect(out).toMatchObject({ teamId: null, priceCents: 500 });
    const row = await d1.prepare('SELECT added_on_site AS s, terms_accepted_at AS t FROM blackminton_players WHERE id = ?').bind(out.id).first<{ s: number; t: number }>();
    expect(row!.s).toBe(1);
    expect(row!.t).toBeGreaterThan(0);
  });

  it('à 20h05, le tournoi sans équipe est refusé ; le jeu libre ou une équipe avec de la place passent', async () => {
    await expect(addOnsitePlayer(db, EVENT, arrivant(), A_20H05)).rejects.toMatchObject({ status: 409 });
    await addOnsitePlayer(db, EVENT, arrivant({ formula: 'free_play', level: null }), A_20H05);
    const lea = await addPlayer(d1, eveningId, { first: 'Léa' });
    const team = await addTeam(d1, eveningId, 'Volants', 'ABCDEF', [lea]);
    const out = await addOnsitePlayer(db, EVENT, arrivant({ email: 'zoe@example.org', teamId: team }), A_20H05);
    expect(await teamOf(d1, out.id)).toBe(team);
  });

  it("n'entre pas dans une équipe complète", async () => {
    const ids = [];
    for (const first of ['A', 'B', 'C', 'D', 'E', 'F']) ids.push(await addPlayer(d1, eveningId, { first }));
    const team = await addTeam(d1, eveningId, 'Pleine', 'ABCDEF', ids);
    await expect(addOnsitePlayer(db, EVENT, arrivant({ teamId: team }), A_19H30)).rejects.toMatchObject({ status: 409 });
  });

  it("un mineur arrive avec un adulte inscrit ; une adresse déjà prise est refusée", async () => {
    await expect(addOnsitePlayer(db, EVENT, arrivant({ isMinor: true, email: null }), A_19H30)).rejects.toMatchObject({ status: 400 });
    const marc = await addPlayer(d1, eveningId, { first: 'Marc' });
    const jade = await addOnsitePlayer(db, EVENT, arrivant({ firstName: 'Jade', isMinor: true, email: 'ignoree@example.org', registrantId: marc }), A_19H30);
    expect(jade.email).toBeNull();
    await expect(addOnsitePlayer(db, EVENT, arrivant({ email: 'MARC@example.org' }), A_19H30)).rejects.toMatchObject({ status: 409 });
  });

  it('refuse après la clôture de la soirée', async () => {
    await d1.prepare('UPDATE blackminton_evenings SET closed_at = 1 WHERE id = ?').bind(eveningId).run();
    await expect(addOnsitePlayer(db, EVENT, arrivant({ formula: 'free_play' }), A_19H30)).rejects.toMatchObject({ status: 409 });
  });
});
