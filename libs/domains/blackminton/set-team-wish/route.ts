import { Hono } from 'hono';
import { Type } from '@sinclair/typebox';
import { createDb } from '@nba/db';
import { tbValidator } from '@hono/typebox-validator';
import { setTeamWish } from './handler';
import { refuseInvalid } from '../shared/validation';
import { TEAM_WISHES } from '../shared/schema';
import type { BlackmintonDeps } from '../shared/routes';

const body = Type.Object({
  eventId: Type.Integer({ minimum: 1 }),
  email: Type.String({ minLength: 3, maxLength: 254 }),
  wish: Type.Union(TEAM_WISHES.map((w) => Type.Literal(w)))
});

/** Le vœu du groupe pour le tournoi, depuis le portail (appelant `blackminton`). */
export const createSetTeamWishRoute = ({ findEvent }: BlackmintonDeps) =>
  new Hono<{ Bindings: { DB: D1Database } }>().put(
    '/portal/registrations/team-wish',
    tbValidator('json', body, refuseInvalid),
    async (c) => {
      const db = createDb(c.env.DB);
      const input = c.req.valid('json');
      return c.json({ success: true, data: await setTeamWish(db, await findEvent(db, input.eventId), input) });
    }
  );
