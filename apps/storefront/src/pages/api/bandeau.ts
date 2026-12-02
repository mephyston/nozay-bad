import type { APIRoute } from 'astro';
import { env as cfEnv } from 'cloudflare:workers';
import { createApiClient } from '@nba/api-client';
import { featureOn } from '@nba/club/context';
import { resolveEnv } from '../../lib/request-context';
import { getActiveMemberStatus } from '../../lib/member-status';
import { fetchMyFixtures, normalizeLicence } from '../../lib/my-fixtures';
import { fetchTodayBirthdays } from '../../lib/birthdays';
import { fetchClubFixtures } from '../../lib/club-fixtures';
import { fetchUpcomingEvents } from '../../lib/agenda';
import { parisToday } from '../../lib/season';
import { buildBannerMessages } from '../../lib/banner-messages';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' } });

/**
 * Les messages du bandeau, pour le profil actif.
 *
 * Demandés par le navigateur une fois par session et par quart d'heure (le composant les
 * garde en `sessionStorage`), et non à chaque page : chaque lecture coûte des requêtes D1,
 * la vraie contrainte du plan gratuit. Les lectures partagées (anniversaires, rencontres du
 * club) passent par le cache de l'API.
 *
 * Chaque source est facultative : une API muette retire ses messages, jamais le bandeau.
 */
export const GET: APIRoute = async ({ locals }) => {
  const session = locals.session;
  if (!session) return json({ success: false, error: 'Non authentifié.' }, 401);
  const active = session.members.find((m: { id: number }) => m.id === session.activeMemberId);
  if (!active) return json({ success: true, data: [] });

  const env = resolveEnv(locals) ?? cfEnv;
  const club = locals.club;
  const today = parisToday(new Date(), club?.settings.timezone);
  const status = await getActiveMemberStatus(env, session);
  const seasonCode = status.seasonCode || null;
  const teams = featureOn(club, 'teams');

  const [myFixtures, orders, birthdays, clubFixtures, events] = await Promise.all([
    // Les six prochaines suffisent : le bandeau ne regarde que les sept jours à venir, et chaque
    // rencontre rendue coûte une lecture de sa composition.
    teams ? fetchMyFixtures(env, seasonCode, normalizeLicence(active.licence), 6) : Promise.resolve([]),
    featureOn(club, 'shop') ? fetchOrdersToPay(env, active.id) : Promise.resolve([]),
    featureOn(club, 'birthdays') ? fetchTodayBirthdays(env) : Promise.resolve([]),
    teams ? fetchClubFixtures(env, seasonCode, { from: today, to: today }) : Promise.resolve({ fixtures: [], teams: [] }),
    // Au nom du profil actif : `myGuests` dit s'il est déjà inscrit.
    featureOn(club, 'events') ? fetchUpcomingEvents(env, 20, active.id) : Promise.resolve([])
  ]);

  return json({
    success: true,
    data: buildBannerMessages({
      today,
      myFixtures,
      membershipRemainingCents: status.paid ? 0 : status.amountRemainingCents,
      ordersToPay: orders,
      birthdays: birthdays.map((b) => ({ name: `${b.firstName} ${b.lastName}`.trim(), age: b.age })),
      clubFixturesToday: clubFixtures.fixtures.filter((f) => f.date?.startsWith(today)).length,
      tournaments: events
        .filter((e) => e.category === 'tournoi' && e.registration === 'open' && e.myGuests === null)
        .map((e) => ({ id: e.id, title: e.title, startsAt: e.startsAt }))
    })
  });
};

/** Les commandes de la boutique en attente de paiement, une fois chacune. */
async function fetchOrdersToPay(env: unknown, memberId: number): Promise<Array<{ id: number; totalAmountCents: number }>> {
  try {
    const res = await createApiClient(env as never).fetch(`http://localhost/shop/orders?memberId=${memberId}`);
    if (!res.ok) return [];
    const rows = (((await res.json()) as { data?: Array<{ order?: { id: number; status: string; totalAmountCents: number } }> }).data ?? []);
    const byId = new Map<number, number>();
    for (const row of rows) {
      if (row.order?.status === 'awaiting_payment') byId.set(row.order.id, row.order.totalAmountCents);
    }
    return [...byId].map(([id, totalAmountCents]) => ({ id, totalAmountCents }));
  } catch {
    return [];
  }
}
