import { describe, it, expect, beforeEach } from 'vitest';
import { setupMockDb } from '@nba/db/test-utils';
import { type Db } from '@nba/db';
import { redeemMemberPass } from './handler';
import { passHash } from '../shared/member-pass';
import { NOW } from '../shared/test-fixtures';

describe("le portail échange le passe d'un adhérent (RF-BLK-002)", () => {
  let db: Db;
  let d1: D1Database;

  beforeEach(async () => {
    const setup = await setupMockDb();
    db = setup.db;
    d1 = setup.mockD1 as unknown as D1Database;
  });

  const poser = async (pass: string, expiresInS: number) =>
    d1.prepare('INSERT INTO blackminton_member_passes (code_hash, email, expires_at, created_at) VALUES (?, ?, ?, ?)')
      .bind(await passHash(pass), 'lea@example.org', Math.floor(NOW.getTime() / 1000) + expiresInS, Math.floor(NOW.getTime() / 1000)).run();

  it('ouvre une seule fois', async () => {
    await poser('a'.repeat(43), 120);
    expect(await redeemMemberPass(db, { pass: 'a'.repeat(43) }, NOW)).toEqual({ email: 'lea@example.org' });
    await expect(redeemMemberPass(db, { pass: 'a'.repeat(43) }, NOW)).rejects.toMatchObject({ status: 410 });
  });

  it('refuse un passe expiré ou inconnu', async () => {
    await poser('b'.repeat(43), -1);
    await expect(redeemMemberPass(db, { pass: 'b'.repeat(43) }, NOW)).rejects.toMatchObject({ status: 410 });
    await expect(redeemMemberPass(db, { pass: 'c'.repeat(43) }, NOW)).rejects.toMatchObject({ status: 410 });
  });
});
