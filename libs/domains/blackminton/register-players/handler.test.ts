import { describe, it, expect, beforeEach } from 'vitest';
import { setupMockDb } from '@nba/db/test-utils';
import { type Db } from '@nba/db';
import { registerPlayers } from './handler';
import type { EventInfo } from '../shared/evening';
import type { RegisterPlayersInput } from './dto';

const EVENT: EventInfo = { id: 5, title: 'Soirée blackminton', startsAt: '2027-01-16T17:30', category: 'blackminton', status: 'published' };
const NOW = new Date('2027-01-05T10:00:00Z');
const MOI = { firstName: ' Alice ', lastName: 'Martin', formula: 'both' as const, level: 'intermediate' as const };

const inscrire = (db: Db, input: Partial<RegisterPlayersInput>) =>
  registerPlayers(db, EVENT, { eventId: 5, email: 'Alice@Example.org', others: [], acceptTerms: true, ...input }, NOW);

describe('inscription sur le portail', () => {
  let db: Db;
  let d1: D1Database;

  beforeEach(async () => {
    const setup = await setupMockDb();
    db = setup.db;
    d1 = setup.mockD1 as unknown as D1Database;
  });

  /** Ouvre les inscriptions de la soirée (créée à la première lecture). */
  async function ouvrir() {
    await inscrire(db, { self: MOI }).catch(() => undefined);
    await d1.prepare("UPDATE blackminton_evenings SET registration_opens_at = '2027-01-01T00:00'").run();
  }

  it('refuse tant que les inscriptions ne sont pas ouvertes', async () => {
    await expect(inscrire(db, { self: MOI })).rejects.toMatchObject({ status: 409 });
  });

  it('tournoi lancé : le portail refuse le tournoi, accepte encore le jeu libre', async () => {
    await ouvrir();
    await d1.prepare("INSERT INTO blackminton_tournaments (evening_id, rounds, draw_token, launched_by, launched_at) SELECT id, 0, 'x', 'o', 0 FROM blackminton_evenings").run();
    await expect(inscrire(db, { self: { ...MOI, formula: 'both', level: 'confirmed' } })).rejects.toThrow('Le tournoi a commencé : inscrivez-vous sur place.');
    expect((await inscrire(db, { self: { ...MOI, formula: 'free_play' } })).registrant.lastName).toBe('Martin');
  });

  it("inscrit l'adresse vérifiée, un adulte et un mineur, et dit qui prévenir", async () => {
    await ouvrir();
    const out = await inscrire(db, {
      self: MOI,
      others: [
        { firstName: 'Bruno', lastName: 'Martin', formula: 'free_play', level: 'confirmed', isMinor: false, email: 'bruno@example.org' },
        { firstName: 'Chloé', lastName: 'Martin', formula: 'tournament', level: 'beginner', isMinor: true, photoConsent: true }
      ]
    });
    expect(out.created.map((p) => [p.firstName, p.email, p.level, p.priceCents])).toEqual([
      ['Alice', 'alice@example.org', 'intermediate', 800],
      ['Bruno', 'bruno@example.org', null, 500],
      ['Chloé', null, 'beginner', 500]
    ]);
    expect(out.notices).toEqual([
      { email: 'alice@example.org', firstName: 'Alice', isRegistrant: true },
      { email: 'bruno@example.org', firstName: 'Bruno', isRegistrant: false }
    ]);
  });

  it('refuse une adresse déjà inscrite, sans dire par qui', async () => {
    await ouvrir();
    await inscrire(db, { self: MOI });
    await expect(inscrire(db, { self: MOI })).rejects.toMatchObject({ status: 409, message: "L'adresse alice@example.org est déjà inscrite à cette soirée." });
    await expect(
      inscrire(db, { email: 'autre@example.org', self: MOI, others: [{ ...MOI, isMinor: false, email: 'alice@example.org' }] })
    ).rejects.toMatchObject({ status: 409 });
  });

  it("un inscrit revient ajouter un joueur : seul l'ajouté est rendu", async () => {
    await ouvrir();
    await inscrire(db, { self: MOI });
    const out = await inscrire(db, { others: [{ firstName: 'Dan', lastName: 'Roux', formula: 'free_play', isMinor: true }] });
    expect(out.created.map((p) => p.firstName)).toEqual(['Dan']);
    expect(out.notices).toEqual([]);
  });

  it('exige le niveau pour le tournoi, une adresse pour un adulte ajouté, et de jouer soi-même', async () => {
    await ouvrir();
    await expect(inscrire(db, { self: { ...MOI, level: null } })).rejects.toMatchObject({ status: 400 });
    await expect(inscrire(db, { self: MOI, others: [{ ...MOI, firstName: 'Eve', isMinor: false }] })).rejects.toMatchObject({ status: 400 });
    await expect(inscrire(db, { others: [{ ...MOI, isMinor: true }] })).rejects.toMatchObject({ status: 400 });
  });
});

describe("plafond d'ajouts par inscripteur", () => {
  it('refuse au-delà de dix joueurs ajoutés, démarches successives comprises', async () => {
    const { db, mockD1 } = await setupMockDb();
    const d1 = mockD1 as unknown as D1Database;
    await inscrire(db, { self: MOI }).catch(() => undefined);
    await d1.prepare("UPDATE blackminton_evenings SET registration_opens_at = '2027-01-01T00:00'").run();
    const mineur = (i: number) => ({ firstName: `Enfant${i}`, lastName: 'Martin', formula: 'free_play' as const, isMinor: true });
    await inscrire(db, { self: MOI, others: Array.from({ length: 8 }, (_, i) => mineur(i)) });
    await expect(inscrire(db, { others: [mineur(8), mineur(9), mineur(10)] })).rejects.toMatchObject({ status: 409 });
    await inscrire(db, { others: [mineur(8), mineur(9)] });
  });
});
