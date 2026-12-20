import { Hono } from 'hono';
import { Type } from '@sinclair/typebox';
import { createDb } from '@nba/db';
import { tbValidator } from '@hono/typebox-validator';
import { listOpenCardPayments, startCardPayment, verifyCardPayment } from './handler';
import { FOREIGN_TX_ID_PATTERN } from './dto';
import { eventIdParam, refuseInvalid } from '../shared/validation';
import type { BlackmintonDeps } from '../shared/routes';

const startBody = Type.Object({ playerIds: Type.Array(Type.Integer({ minimum: 1 }), { minItems: 1, maxItems: 30 }) });
const verifyBody = Type.Object({ foreignTxId: Type.String({ pattern: FOREIGN_TX_ID_PATTERN }) });

/**
 * SumUp à l'accueil, depuis l'application caisse (RF-BLK-004) : préparer l'envoi, relire au
 * retour, et revoir ce qui attend encore. La clé SumUp reste dans l'API (`cardLookup`).
 */
export const createPayByCardRoute = ({ findEvent, cardLookup }: BlackmintonDeps) =>
  new Hono<{ Bindings: { DB: D1Database } }>()
    .post('/events/:eventId/card-attempts', tbValidator('param', eventIdParam, refuseInvalid), tbValidator('json', startBody, refuseInvalid), async (c) => {
      const createdBy = c.req.header('x-user-email');
      if (!createdBy) return c.json({ success: false, error: 'Identité de qui encaisse absente.' }, 400);
      const db = createDb(c.env.DB);
      const event = await findEvent(db, Number(c.req.valid('param').eventId));
      return c.json({ success: true, data: await startCardPayment(db, event, { playerIds: c.req.valid('json').playerIds, createdBy }) });
    })
    .get('/events/:eventId/card-attempts', tbValidator('param', eventIdParam, refuseInvalid), async (c) => {
      const db = createDb(c.env.DB);
      const event = await findEvent(db, Number(c.req.valid('param').eventId));
      return c.json({ success: true, data: await listOpenCardPayments(db, cardLookup(c.env), event) });
    })
    .post('/card-attempts/verify', tbValidator('json', verifyBody, refuseInvalid), async (c) => {
      const data = await verifyCardPayment(createDb(c.env.DB), cardLookup(c.env), c.req.valid('json').foreignTxId);
      return c.json({ success: true, data });
    });
