import { defineMiddleware } from 'astro:middleware';
import { loadClubContext } from '@nba/club/context';
import { applySecurityHeaders } from './lib/security';
import { isSameOrigin, json, resolveEnv, sessionSecret } from './lib/http';
import { PLAYER_COOKIE, readCookie, verifyPlayerSession } from './lib/session';

/** Lisibles sans session : l'accueil annonce la soirée à tout visiteur, le suivi du tournoi est public (RF-BLK-007). */
const OPEN_PAGES = new Set(['/', '/connexion', '/connexion/adherent', '/connexion/confirmer', '/mentions-legales', '/confidentialite', '/cookies', '/conditions', '/tournoi', '/direct', '/live', '/ecran']);

export const onRequest = defineMiddleware(async (context, next) => {
  const env = resolveEnv<Record<string, any>>(context.locals);
  if (!isSameOrigin(context.request, context.url)) {
    return applySecurityHeaders(json({ ok: false, error: 'Origine refusée.' }, 403));
  }

  context.locals.club = await loadClubContext(env as any, 'storefront');
  // Éteinte par le club, la fonctionnalité n'a pas de portail.
  if (context.locals.club.features.blackminton === false) {
    return applySecurityHeaders(new Response('Aucune soirée blackminton en ce moment.', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' } }));
  }

  const secret = sessionSecret(env);
  const token = readCookie(context.request.headers.get('cookie'), PLAYER_COOKIE);
  if (secret && token) {
    const session = await verifyPlayerSession(token, secret);
    if (session) context.locals.player = session;
  }
  const path = context.url.pathname;
  const isOpen = OPEN_PAGES.has(path) || path.startsWith('/api/') || path.startsWith('/_astro/') || path === '/logo.png' || path.startsWith('/logo-');
  if (!context.locals.player && !isOpen) {
    return applySecurityHeaders(context.redirect(`/connexion?next=${encodeURIComponent(path)}`));
  }
  return applySecurityHeaders(await next());
});
