/**
 * Connexion par code reçu par courriel, pour les apps ouvertes à des personnes sans
 * compte (la buvette, le portail d'une soirée) : code à usage unique, bornes d'envoi,
 * Turnstile et cookie qui lie la saisie à l'adresse. La session qui suit reste propre
 * à chaque app.
 */
export { generateCode, storeCode, checkCode, CODE_REFUSALS, type CodeCheck, type Kv } from './code';
export { isLimited, verifyTurnstile } from './guards';
export { signPending, verifyPending, httpOnlyCookie, pendingCookie, readCookie } from './pending';
