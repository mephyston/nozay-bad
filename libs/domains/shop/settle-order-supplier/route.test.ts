import { describe, it, expect, vi } from 'vitest';
import { settleOrderSupplierRoute } from './route';

vi.mock('./handler', () => ({
  settleOrderSupplier: vi.fn().mockResolvedValue({ updated: 2, supplierSettledAt: '2026-12-06' })
}));

const poster = (body: unknown) =>
  settleOrderSupplierRoute.request(
    '/orders/supplier-settlement',
    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) },
    { DB: {} as any }
  );

describe('settleOrderSupplierRoute', () => {
  it('pointe les commandes nommées', async () => {
    const res = await poster({ orderIds: [1, 2], settled: true });
    expect(res.status).toBe(200);
    const body = (await res.json()) as any;
    expect(body).toEqual({ success: true, data: { updated: 2, supplierSettledAt: '2026-12-06' } });
  });

  it('refuse un lot vide ou mal formé', async () => {
    expect((await poster({ orderIds: [], settled: true })).status).toBe(400);
    expect((await poster({ orderIds: ['a'], settled: true })).status).toBe(400);
    expect((await poster({ orderIds: [1] })).status).toBe(400);
  });
});
