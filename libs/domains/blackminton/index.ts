import { Hono } from 'hono';
import { createGetEveningRoute } from './get-evening/route';
import { createUpdateEveningSettingsRoute } from './update-evening-settings/route';
import { createGetPublicEveningRoute } from './get-public-evening/route';
import { createRegisterPlayersRoute } from './register-players/route';
import { createGetMyRegistrationRoute } from './get-my-registration/route';
import { createCancelRegistrationRoute } from './cancel-registration/route';
import { createUpdateRegistrationRoute } from './update-registration/route';
import { createCreateTeamRoute } from './create-team/route';
import { createSetPlayerTeamRoute } from './set-player-team/route';
import { createUpdateTeamRoute } from './update-team/route';
import { createListRegistrationsRoute } from './list-registrations/route';
import { createRecordPaymentsRoute } from './record-payments/route';
import { createCancelPaymentRoute } from './cancel-payment/route';
import { createEditPlayerRoute } from './edit-player/route';
import { createAddOnsitePlayerRoute } from './add-onsite-player/route';
import { createRemovePlayerRoute } from './remove-player/route';
import { createPayByCardRoute } from './pay-by-card/route';
import type { BlackmintonDeps } from './shared/routes';

export type Bindings = { DB: D1Database };
export type { BlackmintonDeps } from './shared/routes';
export type { EventInfo, RegistrationState } from './shared/evening';
export type { EveningView } from './shared/open-evening';
export type { PublicEvening } from './get-public-evening/dto';
export type { RegisterPlayersInput, RegisterPlayersOutput, RegistrationNotice, AddedPlayerInput, PlayerInput } from './register-players/dto';
export type { MyRegistration } from './get-my-registration/dto';
export type { PlayerView } from './shared/player-view';
export type { TeamView } from './shared/team-view';
export type { RecordPaymentsOutput } from './record-payments/handler';
export type { PaymentState, PaymentStatus, PaymentLine } from './shared/payments';
export type { CardLookup, CardTransaction, CardAttemptState, NewCardAttempt } from './pay-by-card/dto';
export { verifyPendingCardPayments } from './pay-by-card/handler';
export type { Roster, RosterGroup, RosterPlayer, RosterTeam } from './list-registrations/dto';
export { FORMULAS, LEVELS, PAYMENT_METHODS, type Formula, type Level, type PaymentMethod } from './shared/schema';

/** Le routeur du domaine, monté sous `/blackminton` par l'API qui lui fournit l'agenda. */
export function createBlackmintonRouter(deps: BlackmintonDeps) {
  const router = new Hono<{ Bindings: Bindings }>();
  router.route('/', createGetEveningRoute(deps));
  router.route('/', createUpdateEveningSettingsRoute(deps));
  router.route('/', createGetPublicEveningRoute(deps));
  router.route('/', createRegisterPlayersRoute(deps));
  router.route('/', createGetMyRegistrationRoute(deps));
  router.route('/', createCancelRegistrationRoute(deps));
  router.route('/', createUpdateRegistrationRoute(deps));
  router.route('/', createCreateTeamRoute(deps));
  router.route('/', createSetPlayerTeamRoute(deps));
  router.route('/', createUpdateTeamRoute(deps));
  router.route('/', createListRegistrationsRoute(deps));
  router.route('/', createRecordPaymentsRoute(deps));
  router.route('/', createCancelPaymentRoute(deps));
  router.route('/', createEditPlayerRoute(deps));
  router.route('/', createAddOnsitePlayerRoute(deps));
  router.route('/', createRemovePlayerRoute(deps));
  router.route('/', createPayByCardRoute(deps));
  return router;
}
