import { Hono } from 'hono';
import { Type } from '@sinclair/typebox';
import { createDb } from '@nba/db';
import { tbValidator } from '@hono/typebox-validator';
import { launchTournament } from './handler';
import { eventIdParam, refuseInvalid } from '../shared/validation';
import type { BlackmintonDeps } from '../shared/routes';

const body = Type.Object({ rounds: Type.Optional(Type.Integer({ minimum: 1, maximum: 30 })) });

/** Lancer le tournoi (organisateurs). */
export const createLaunchTournamentRoute = ({ findEvent }: BlackmintonDeps) =>
  new Hono<{ Bindings: { DB: D1Database } }>().post(
    '/events/:eventId/tournament',
    tbValidator('param', eventIdParam, refuseInvalid),
    tbValidator('json', body, refuseInvalid),
    async (c) => {
      const launchedBy = c.req.header('x-user-email');
      if (!launchedBy) return c.json({ success: false, error: 'Identité de qui lance absente.' }, 400);
      const db = createDb(c.env.DB);
      const event = await findEvent(db, Number(c.req.valid('param').eventId));
      return c.json({ success: true, data: await launchTournament(db, event, { ...c.req.valid('json'), launchedBy }) });
    }
  );
