import { Hono } from 'hono';
import { createGetEveningRoute } from './get-evening/route';
import { createUpdateEveningSettingsRoute } from './update-evening-settings/route';
import { createGetPublicEveningRoute } from './get-public-evening/route';
import type { BlackmintonDeps } from './shared/routes';

export type Bindings = { DB: D1Database };
export type { BlackmintonDeps } from './shared/routes';
export type { EventInfo, RegistrationState } from './shared/evening';
export type { EveningView } from './shared/open-evening';
export type { PublicEvening } from './get-public-evening/dto';
export { FORMULAS, LEVELS, PAYMENT_METHODS, type Formula, type Level, type PaymentMethod } from './shared/schema';

/** Le routeur du domaine, monté sous `/blackminton` par l'API qui lui fournit l'agenda. */
export function createBlackmintonRouter(deps: BlackmintonDeps) {
  const router = new Hono<{ Bindings: Bindings }>();
  router.route('/', createGetEveningRoute(deps));
  router.route('/', createUpdateEveningSettingsRoute(deps));
  router.route('/', createGetPublicEveningRoute(deps));
  return router;
}
