import { Hono } from 'hono';
import { Type } from '@sinclair/typebox';
import { createDb } from '@nba/db';
import { tbValidator } from '@hono/typebox-validator';
import { recordPayments } from './handler';
import { eventIdParam, refuseInvalid } from '../shared/validation';
import type { BlackmintonDeps } from '../shared/routes';

const playerIds = Type.Array(Type.Integer({ minimum: 1 }), { minItems: 1, maxItems: 30 });
// SumUp n'entre jamais par ici : seule la relecture chez SumUp l'enregistre (pay-by-card).
const paymentBody = Type.Object({ playerIds, method: Type.Literal('cash') });
const offerBody = Type.Object({ playerIds });

/**
 * Encaissement à l'accueil, depuis l'admin ou la caisse : l'un et l'autre affirment l'adresse
 * de qui encaisse. Offrir a sa propre adresse, car ce n'est pas encaisser : c'est une décision
 * d'organisateur, que la caissière ou le caissier n'a pas (route-permissions.ts).
 */
export const createRecordPaymentsRoute = ({ findEvent }: BlackmintonDeps) =>
  new Hono<{ Bindings: { DB: D1Database } }>()
    .post('/events/:eventId/payments', tbValidator('param', eventIdParam, refuseInvalid), tbValidator('json', paymentBody, refuseInvalid), async (c) => {
      const recordedBy = c.req.header('x-user-email');
      // Qui encaisse est tracé ; sans adresse affirmée, l'appelant est mal câblé : on refuse.
      if (!recordedBy) return c.json({ success: false, error: 'Identité de qui encaisse absente.' }, 400);
      const db = createDb(c.env.DB);
      const event = await findEvent(db, Number(c.req.valid('param').eventId));
      return c.json({ success: true, data: await recordPayments(db, event, { ...c.req.valid('json'), recordedBy }) });
    })
    .post('/events/:eventId/offers', tbValidator('param', eventIdParam, refuseInvalid), tbValidator('json', offerBody, refuseInvalid), async (c) => {
      const recordedBy = c.req.header('x-user-email');
      if (!recordedBy) return c.json({ success: false, error: 'Identité de qui offre absente.' }, 400);
      const db = createDb(c.env.DB);
      const event = await findEvent(db, Number(c.req.valid('param').eventId));
      const input = { playerIds: c.req.valid('json').playerIds, method: 'offered' as const, recordedBy };
      return c.json({ success: true, data: await recordPayments(db, event, input) });
    });
