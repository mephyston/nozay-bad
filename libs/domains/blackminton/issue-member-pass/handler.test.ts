import { describe, it, expect, beforeEach } from 'vitest';
import { setupMockDb } from '@nba/db/test-utils';
import { type Db } from '@nba/db';
import { issueMemberPass } from './handler';
import { passHash } from '../shared/member-pass';
import { NOW } from '../shared/test-fixtures';

describe("passage de l'espace adhérent au portail (RF-BLK-002)", () => {
  let db: Db;
  let d1: D1Database;

  beforeEach(async () => {
    const setup = await setupMockDb();
    db = setup.db;
    d1 = setup.mockD1 as unknown as D1Database;
  });

  it("ne garde que l'empreinte du passe, pour l'adresse vérifiée, deux minutes", async () => {
    const { pass, expiresAt } = await issueMemberPass(db, { email: ' Lea@Example.org ' }, NOW);
    const stored = await d1.prepare('SELECT code_hash AS h, email FROM blackminton_member_passes').first<{ h: string; email: string }>();
    expect(stored).toEqual({ h: await passHash(pass), email: 'lea@example.org' });
    expect(pass).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(new Date(expiresAt).getTime() - NOW.getTime()).toBe(120_000);
  });
});
