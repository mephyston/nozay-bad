import { Hono } from 'hono';
import { Type } from '@sinclair/typebox';
import { createDb } from '@nba/db';
import { tbValidator } from '@hono/typebox-validator';
import { createTeam } from './handler';
import { refuseInvalid } from '../shared/validation';
import type { BlackmintonDeps } from '../shared/routes';

const body = Type.Object({
  eventId: Type.Integer({ minimum: 1 }),
  email: Type.String({ minLength: 3, maxLength: 254 }),
  name: Type.String({ minLength: 1, maxLength: 60 }),
  completable: Type.Boolean()
});

/** Création d'équipe depuis le portail (appelant `blackminton`, qui a vérifié l'adresse). */
export const createCreateTeamRoute = ({ findEvent }: BlackmintonDeps) =>
  new Hono<{ Bindings: { DB: D1Database } }>().post('/portal/teams', tbValidator('json', body, refuseInvalid), async (c) => {
    const db = createDb(c.env.DB);
    const input = c.req.valid('json');
    return c.json({ success: true, data: await createTeam(db, await findEvent(db, input.eventId), input) }, 201);
  });
