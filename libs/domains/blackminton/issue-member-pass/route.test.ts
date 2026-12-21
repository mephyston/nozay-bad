import { describe, it, expect, beforeEach } from 'vitest';
import { setupMockDb } from '@nba/db/test-utils';
import { createIssueMemberPassRoute } from './route';

describe('seul l’espace adhérent obtient un passe (RF-BLK-002)', () => {
  let DB: D1Database;

  beforeEach(async () => {
    DB = (await setupMockDb()).mockD1 as unknown as D1Database;
  });

  const demander = (caller: string) =>
    createIssueMemberPassRoute().request('/member-pass', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-caller': caller },
      body: JSON.stringify({ email: 'lea@example.org' })
    }, { DB });

  it('refuse le site public et tout autre appelant', async () => {
    for (const caller of ['website', 'blackminton', 'admin', '']) expect((await demander(caller)).status).toBe(403);
    expect((await DB.prepare('SELECT COUNT(*) AS n FROM blackminton_member_passes').first<{ n: number }>())?.n).toBe(0);
  });

  it("délivre un passe à l'espace adhérent", async () => {
    const res = await demander('storefront');
    expect(res.status).toBe(200);
    expect(((await res.json()) as { data: { pass: string } }).data.pass).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });
});
