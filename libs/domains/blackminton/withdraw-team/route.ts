import { Hono } from 'hono';
import { Type } from '@sinclair/typebox';
import { createDb } from '@nba/db';
import { tbValidator } from '@hono/typebox-validator';
import { withdrawTeam } from './handler';
import { refuseInvalid } from '../shared/validation';
import type { BlackmintonDeps } from '../shared/routes';

const param = Type.Object({ eventId: Type.String({ pattern: '^[0-9]+$' }), teamId: Type.String({ pattern: '^[0-9]+$' }) });

/** Retirer une équipe du tournoi (organisateurs). */
export const createWithdrawTeamRoute = ({ findEvent }: BlackmintonDeps) =>
  new Hono<{ Bindings: { DB: D1Database } }>().post('/events/:eventId/tournament/teams/:teamId/withdraw', tbValidator('param', param, refuseInvalid), async (c) => {
    const db = createDb(c.env.DB);
    const { eventId, teamId } = c.req.valid('param');
    return c.json({ success: true, data: await withdrawTeam(db, await findEvent(db, Number(eventId)), Number(teamId)) });
  });
