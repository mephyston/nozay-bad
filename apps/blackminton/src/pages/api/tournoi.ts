import type { APIRoute } from 'astro';
import { nextEvening, tournament } from '../../lib/portal-api';
import { json, resolveEnv } from '../../lib/http';

/** Le suivi public du tournoi, relu toutes les 15 s par la page et l'écran projeté (RF-BLK-007). */
export const GET: APIRoute = async ({ locals }) => {
  const env = resolveEnv<Record<string, any>>(locals);
  const evening = await nextEvening(env);
  const data = evening ? await tournament(env, evening.eventId) : null;
  return json({ ok: true, tournament: data }, 200, { 'Cache-Control': 'no-store' });
};
