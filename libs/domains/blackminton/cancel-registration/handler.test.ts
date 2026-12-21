import { describe, it, expect, beforeEach } from 'vitest';
import { setupMockDb } from '@nba/db/test-utils';
import { type Db } from '@nba/db';
import { cancelRegistration } from './handler';
import { addPlayer, EVENT, NOW, openRegistrations } from '../shared/test-fixtures';

describe("annulation d'une inscription", () => {
  let db: Db;
  let d1: D1Database;
  let eveningId: number;

  beforeEach(async () => {
    const setup = await setupMockDb();
    db = setup.db;
    d1 = setup.mockD1 as unknown as D1Database;
    eveningId = await openRegistrations(d1);
  });

  const count = async () => (await d1.prepare('SELECT COUNT(*) AS n FROM blackminton_players').first<{ n: number }>())!.n;
  const annuler = (email: string, playerId: number) => cancelRegistration(db, EVENT, { eventId: EVENT.id, email, playerId }, NOW);

  it("l'inscripteur annule un joueur qu'il a inscrit, et un adulte ajouté s'annule lui-même", async () => {
    const alice = await addPlayer(d1, eveningId, { first: 'Alice' });
    const chloe = await addPlayer(d1, eveningId, { first: 'Chloé', minor: true, registrant: alice });
    const bruno = await addPlayer(d1, eveningId, { first: 'Bruno', registrant: alice });
    await annuler('alice@example.org', chloe);
    await annuler('bruno@example.org', bruno);
    expect(await count()).toBe(1);
  });

  it("on n'annule pas le joueur d'un autre, ni un inscripteur qui laisserait un mineur seul", async () => {
    const alice = await addPlayer(d1, eveningId, { first: 'Alice' });
    const bruno = await addPlayer(d1, eveningId, { first: 'Bruno', registrant: alice });
    await addPlayer(d1, eveningId, { first: 'Chloé', minor: true, registrant: alice });
    const dan = await addPlayer(d1, eveningId, { first: 'Dan' });
    await expect(annuler('bruno@example.org', alice)).rejects.toMatchObject({ status: 404 });
    await expect(annuler('alice@example.org', dan)).rejects.toMatchObject({ status: 404 });
    await expect(annuler('alice@example.org', alice)).rejects.toMatchObject({ status: 409 });
    expect(bruno).toBeGreaterThan(0);
    expect(await count()).toBe(4);
  });

  it("on n'annule pas un adulte ajouté qui a lui-même inscrit un mineur, avant ce mineur", async () => {
    const alice = await addPlayer(d1, eveningId, { first: 'Alice' });
    const bruno = await addPlayer(d1, eveningId, { first: 'Bruno', registrant: alice });
    const leo = await addPlayer(d1, eveningId, { first: 'Léo', minor: true, registrant: bruno });
    await expect(annuler('alice@example.org', bruno)).rejects.toMatchObject({ status: 409 });
    await annuler('bruno@example.org', leo);
    await annuler('alice@example.org', bruno);
    expect(await count()).toBe(1);
  });

  it("l'inscripteur qui s'annule laisse ses adultes inscrits, devenus autonomes", async () => {
    const alice = await addPlayer(d1, eveningId, { first: 'Alice' });
    const bruno = await addPlayer(d1, eveningId, { first: 'Bruno', registrant: alice });
    await annuler('alice@example.org', alice);
    const row = await d1.prepare('SELECT registrant_id FROM blackminton_players WHERE id = ?').bind(bruno).first<{ registrant_id: number | null }>();
    expect(row?.registrant_id).toBeNull();
  });

  it("un joueur déjà encaissé sur place n'annule plus seul", async () => {
    const alice = await addPlayer(d1, eveningId, { first: 'Alice' });
    await d1.prepare("INSERT INTO blackminton_payments (evening_id, player_id, amount_cents, method, formula, recorded_by, created_at) VALUES (?, ?, 800, 'cash', 'both', 'orga@example.org', 0)").bind(eveningId, alice).run();
    await expect(annuler('alice@example.org', alice)).rejects.toMatchObject({ status: 409 });
    expect(await count()).toBe(1);
  });
});
