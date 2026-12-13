import { Hono } from 'hono';
import { createDb } from '@nba/db';
import { tbValidator } from '@hono/typebox-validator';
import {
  approveExpense,
  rejectExpense,
  cancelExpenseApproval,
  updateExpense
} from './handler';
import { Value } from '@sinclair/typebox/value';
import { approveExpenseSchema, updateExpenseSchema } from './validator';

export type Bindings = {
  DB: D1Database;
};

export const updateExpenseRoute = new Hono<{ Bindings: Bindings }>();

updateExpenseRoute.post('/:id/approve', async (c) => {
  if (!c.env || !c.env.DB) {
    return c.json({ success: false, error: 'Database binding DB is missing' }, 500);
  }
  const id = parseInt(c.req.param('id'));
  if (isNaN(id)) {
    return c.json({ success: false, error: 'Identifiant invalide' }, 400);
  }
  // Corps facultatif : sans lui, le remboursement part par virement, comme avant.
  const corps = await c.req.json().catch(() => ({}));
  if (!Value.Check(approveExpenseSchema, corps)) {
    return c.json({ success: false, error: 'Mode de remboursement invalide : virement ou espèces.' }, 400);
  }
  const db = createDb(c.env.DB);

  const updatedExpense = await approveExpense(db, id, corps.paidWith);
  return c.json({ success: true, data: updatedExpense });
});

updateExpenseRoute.post('/:id/reject', async (c) => {
  if (!c.env || !c.env.DB) {
    return c.json({ success: false, error: 'Database binding DB is missing' }, 500);
  }
  const id = parseInt(c.req.param('id'));
  if (isNaN(id)) {
    return c.json({ success: false, error: 'Identifiant invalide' }, 400);
  }
  const db = createDb(c.env.DB);

  const updatedExpense = await rejectExpense(db, id);
  return c.json({ success: true, data: updatedExpense });
});

updateExpenseRoute.post('/:id/cancel', async (c) => {
  if (!c.env || !c.env.DB) {
    return c.json({ success: false, error: 'Database binding DB is missing' }, 500);
  }
  const id = parseInt(c.req.param('id'));
  if (isNaN(id)) {
    return c.json({ success: false, error: 'Identifiant invalide' }, 400);
  }
  const db = createDb(c.env.DB);

  const updatedExpense = await cancelExpenseApproval(db, id);
  return c.json({ success: true, data: updatedExpense });
});

updateExpenseRoute.put('/:id', tbValidator('json', updateExpenseSchema, (result, c) => {
  if (!result.success) {
    return c.json({ success: false, error: 'Validation failed: ' + [...result.errors].map(e => `${(e as any).path || (e as any).instancePath?.replace(/^\//, '') || 'field'}: ${e.message}`).join(', ') }, 400);
  }
}), async (c) => {
  if (!c.env || !c.env.DB) {
    return c.json({ success: false, error: 'Database binding DB is missing' }, 500);
  }
  const id = parseInt(c.req.param('id'));
  if (isNaN(id)) {
    return c.json({ success: false, error: 'Identifiant invalide' }, 400);
  }
  const body = c.req.valid('json');
  const db = createDb(c.env.DB);

  const updated = await updateExpense(db, id, body);
  return c.json({ success: true, data: updated });
});
