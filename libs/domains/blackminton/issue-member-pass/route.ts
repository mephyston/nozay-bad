import { Hono } from 'hono';
import { Type } from '@sinclair/typebox';
import { createDb } from '@nba/db';
import { tbValidator } from '@hono/typebox-validator';
import { issueMemberPass } from './handler';
import { refuseInvalid } from '../shared/validation';

const body = Type.Object({ email: Type.String({ minLength: 3, maxLength: 254 }) });

/**
 * Le passe d'un adhérent vers le portail. Route `service` : le site public y aurait accès
 * comme l'espace adhérent, or lui seul vérifie l'adresse. La route refuse donc tout autre
 * appelant.
 */
export const createIssueMemberPassRoute = () =>
  new Hono<{ Bindings: { DB: D1Database } }>().post('/member-pass', tbValidator('json', body, refuseInvalid), async (c) => {
    if (c.req.header('x-caller') !== 'storefront') return c.json({ success: false, error: 'Accès refusé' }, 403);
    return c.json({ success: true, data: await issueMemberPass(createDb(c.env.DB), c.req.valid('json')) });
  });
