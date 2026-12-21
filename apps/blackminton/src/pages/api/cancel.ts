import type { APIRoute } from 'astro';
import { json, resolveEnv } from '../../lib/http';
import { cancel } from '../../lib/portal-api';

/** Annule au nom de l'adresse vérifiée : sa propre inscription ou celle d'un joueur qu'elle a inscrit. */
export const POST: APIRoute = async ({ request, locals }) => {
  const player = locals.player;
  if (!player) return json({ ok: false, error: 'Session expirée. Reconnectez-vous.' }, 401);
  const body = (await request.json().catch(() => null)) as { eventId?: number; playerId?: number } | null;
  if (typeof body?.eventId !== 'number' || typeof body?.playerId !== 'number') return json({ ok: false, error: 'Demande invalide.' }, 400);
  const result = await cancel(resolveEnv<any>(locals), body.eventId, player.email, body.playerId);
  return result.ok ? json({ ok: true }) : json({ ok: false, error: result.error }, result.status);
};
