import { Hono } from 'hono';
import { Type } from '@sinclair/typebox';
import { createDb } from '@nba/db';
import { tbValidator } from '@hono/typebox-validator';
import { recordPayments } from './handler';
import { eventIdParam, refuseInvalid } from '../shared/validation';
import { PAYMENT_METHODS } from '../shared/schema';
import type { BlackmintonDeps } from '../shared/routes';

const body = Type.Object({
  playerIds: Type.Array(Type.Integer({ minimum: 1 }), { minItems: 1, maxItems: 30 }),
  method: Type.Union(PAYMENT_METHODS.map((m) => Type.Literal(m)))
});

/** Encaissement à l'accueil, depuis l'admin ou la caisse : l'un et l'autre affirment l'adresse de qui encaisse. */
export const createRecordPaymentsRoute = ({ findEvent }: BlackmintonDeps) =>
  new Hono<{ Bindings: { DB: D1Database } }>().post(
    '/events/:eventId/payments',
    tbValidator('param', eventIdParam, refuseInvalid),
    tbValidator('json', body, refuseInvalid),
    async (c) => {
      const db = createDb(c.env.DB);
      const eventId = Number(c.req.valid('param').eventId);
      // Qui encaisse est tracé ; sans adresse affirmée, l'appelant est mal câblé : on refuse.
      const recordedBy = c.req.header('x-user-email');
      if (!recordedBy) return c.json({ success: false, error: 'Identité de qui encaisse absente.' }, 400);
      const data = await recordPayments(db, await findEvent(db, eventId), { ...c.req.valid('json'), recordedBy });
      return c.json({ success: true, data });
    }
  );
