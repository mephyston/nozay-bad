import type { APIRoute } from 'astro';
import { json, resolveEnv } from '../../lib/http';
import { portalWrite } from '../../lib/portal-api';

/**
 * Les modifications d'inscription du portail : un joueur, ou le vœu du groupe pour le tournoi. L'adresse qui agit vient
 * de la session signée, jamais du corps : l'API vérifie ensuite que ce joueur peut agir.
 */
export const POST: APIRoute = async ({ request, locals }) => {
  const player = locals.player;
  if (!player) return json({ ok: false, error: 'Session expirée. Reconnectez-vous.' }, 401);
  const body = (await request.json().catch(() => null)) as Record<string, any> | null;
  if (!body || typeof body.eventId !== 'number') return json({ ok: false, error: 'Demande invalide.' }, 400);

  const env = resolveEnv<any>(locals);
  const base = { eventId: body.eventId, email: player.email };
  const id = (v: unknown) => (Number.isInteger(v) && (v as number) > 0 ? (v as number) : null);

  let result;
  switch (body.action) {
    case 'team-wish': {
      const wish = body.wish === 'own' || body.wish === 'open' ? body.wish : null;
      if (!wish) return json({ ok: false, error: 'Demande invalide.' }, 400);
      result = await portalWrite(env, 'PUT', '/blackminton/portal/registrations/team-wish', { ...base, wish });
      break;
    }
    case 'update-player': {
      const playerId = id(body.playerId);
      if (!playerId) return json({ ok: false, error: 'Demande invalide.' }, 400);
      const { formula, level, photoConsent } = body;
      result = await portalWrite(env, 'PUT', `/blackminton/portal/players/${playerId}`, { ...base, formula, level, photoConsent });
      break;
    }
    default:
      return json({ ok: false, error: 'Demande invalide.' }, 400);
  }
  return result.ok ? json({ ok: true, data: result.data }) : json({ ok: false, error: result.error }, result.status);
};
