import { Hono } from 'hono';
import { createDb } from '@nba/db';
import { tbValidator } from '@hono/typebox-validator';
import { settleOrderSupplier } from './handler';
import { settleOrderSupplierSchema } from './validator';

export type Bindings = {
  DB: D1Database;
};

export const settleOrderSupplierRoute = new Hono<{ Bindings: Bindings }>();

settleOrderSupplierRoute.post(
  '/orders/supplier-settlement',
  tbValidator('json', settleOrderSupplierSchema, (result, c) => {
    if (!result.success) {
      return c.json({ success: false, error: 'Validation failed: ' + [...result.errors].map(e => `${(e as any).path || (e as any).instancePath?.replace(/^\//, '') || 'field'}: ${e.message}`).join(', ') }, 400);
    }
  }),
  async (c) => {
    if (!c.env || !c.env.DB) {
      return c.json({ success: false, error: 'Database binding DB is missing' }, 500);
    }
    const db = createDb(c.env.DB);
    const data = await settleOrderSupplier(db, c.req.valid('json'));
    return c.json({ success: true, data });
  }
);
