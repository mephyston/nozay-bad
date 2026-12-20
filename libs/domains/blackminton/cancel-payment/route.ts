import { Hono } from 'hono';
import { Type } from '@sinclair/typebox';
import { createDb } from '@nba/db';
import { tbValidator } from '@hono/typebox-validator';
import { cancelPayment } from './handler';
import { refuseInvalid } from '../shared/validation';
import type { BlackmintonDeps } from '../shared/routes';

const param = Type.Object({ eventId: Type.String({ pattern: '^[0-9]+$' }), paymentId: Type.String({ pattern: '^[0-9]+$' }) });

/** Annulation d'un paiement, réservée aux organisateurs (admin). */
export const createCancelPaymentRoute = ({ findEvent }: BlackmintonDeps) =>
  new Hono<{ Bindings: { DB: D1Database } }>().post('/events/:eventId/payments/:paymentId/cancel', tbValidator('param', param, refuseInvalid), async (c) => {
    const db = createDb(c.env.DB);
    const { eventId, paymentId } = c.req.valid('param');
    return c.json({ success: true, data: await cancelPayment(db, await findEvent(db, Number(eventId)), Number(paymentId)) });
  });
