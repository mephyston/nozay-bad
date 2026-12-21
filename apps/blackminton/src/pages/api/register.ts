import type { APIRoute } from 'astro';
import { deliver } from '@nba/mailer';
import { isLimited } from '@nba/otp';
import { IS_DEV, json, resolveEnv } from '../../lib/http';
import { register } from '../../lib/portal-api';
import { addedMail, confirmationMail, mailClub } from '../../lib/mails';

/**
 * Inscrit au nom de l'adresse vérifiée : le navigateur ne choisit jamais l'adresse qui
 * inscrit. Les courriels partent ensuite ; un envoi raté n'annule pas l'inscription.
 */
export const POST: APIRoute = async ({ request, locals, url }) => {
  const player = locals.player;
  if (!player) return json({ ok: false, error: 'Session expirée. Reconnectez-vous.' }, 401);
  const env = resolveEnv<any>(locals);

  const body = (await request.json().catch(() => null)) as Record<string, any> | null;
  if (!body || typeof body.eventId !== 'number') return json({ ok: false, error: 'Demande invalide.' }, 400);
  // Chaque démarche envoie des courriels du club : une borne par adresse, en plus du plafond de l'API.
  const devBypass = IS_DEV && env.AUTH_RATE_LIMIT_DISABLED === 'true';
  if (!devBypass && (await isLimited(env.RATE_LIMIT_KV, `blackminton-register:${player.email}`, 10, 3600))) {
    return json({ ok: false, error: 'Trop de demandes. Réessayez dans une heure.' }, 429);
  }
  if (body.acceptTerms !== true) return json({ ok: false, error: "Acceptez les conditions d'inscription pour continuer." }, 400);

  const result = await register(env, {
    eventId: body.eventId,
    email: player.email,
    self: body.self ?? null,
    others: Array.isArray(body.others) ? body.others : [],
    ...(body.teamWish === 'own' || body.teamWish === 'open' ? { teamWish: body.teamWish } : {}),
    acceptTerms: true
  });
  if (!result.ok) return json({ ok: false, error: result.error }, result.status);

  const { eveningTitle, registrant, created, notices, totalCents } = result.data;
  const club = mailClub(locals);
  const portalUrl = `${url.origin}/inscription`;
  const by = `${registrant.firstName} ${registrant.lastName}`;
  const sends = [
    deliver(env, club, player.email, confirmationMail(eveningTitle, created, totalCents, portalUrl), (mode) =>
      console.info(`[blackminton][${mode}] confirmation pour ${player.email} (courriel NON envoyé)`)
    ),
    ...notices
      .filter((n) => !n.isRegistrant)
      .map((n) => {
        const added = created.find((p) => p.email === n.email)!;
        return deliver(env, club, n.email, addedMail(eveningTitle, by, added, portalUrl), (mode) =>
          console.info(`[blackminton][${mode}] « vous a inscrit » pour ${n.email} (courriel NON envoyé)`)
        );
      })
  ];
  const sent = await Promise.all(sends);
  const failed = sent.filter((s) => !s.ok).length;
  if (failed) console.error(`[blackminton] ${failed} courriel(s) d'inscription non envoyé(s)`);
  return json({ ok: true, created: created.length, mailFailures: failed });
};
