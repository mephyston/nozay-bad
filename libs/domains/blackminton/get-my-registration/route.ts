import { Hono } from 'hono';
import { Type } from '@sinclair/typebox';
import { createDb } from '@nba/db';
import { tbValidator } from '@hono/typebox-validator';
import { getMyRegistration } from './handler';
import { refuseInvalid } from '../shared/validation';
import type { BlackmintonDeps } from '../shared/routes';

const body = Type.Object({ eventId: Type.Integer({ minimum: 1 }), email: Type.String({ minLength: 3, maxLength: 254 }) });

/**
 * L'inscription de l'adresse que le portail a vérifiée (appelant `blackminton`). Une
 * lecture, mais en POST : l'adresse ne passe pas dans une URL, que les journaux gardent.
 */
export const createGetMyRegistrationRoute = ({ findEvent }: BlackmintonDeps) =>
  new Hono<{ Bindings: { DB: D1Database } }>().post('/portal/registrations/mine', tbValidator('json', body, refuseInvalid), async (c) => {
    const db = createDb(c.env.DB);
    const { eventId, email } = c.req.valid('json');
    return c.json({ success: true, data: await getMyRegistration(db, await findEvent(db, eventId), email) });
  });
