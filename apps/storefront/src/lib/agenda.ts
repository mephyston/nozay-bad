import { createApiClient } from '@nba/api-client';

export interface AgendaEvent {
  id: number;
  slug: string;
  title: string;
  /** Date-heure locale ISO sans fuseau : « 2026-11-14T09:00 ». */
  startsAt: string;
  endsAt: string | null;
  allDay: boolean;
  category: 'competition' | 'interclubs' | 'tournoi' | 'stage' | 'vie_du_club' | 'assemblee' | 'blackminton';
  venueLabel: string | null;
  externalUrl: string | null;
  /** État des inscriptions. `none` : l'événement n'en propose pas. */
  registration: 'none' | 'open' | 'closed';
  registrationCount: number;
  /** Couverts à prévoir : les inscrits et leurs accompagnants. */
  attendeeCount: number;
  /**
   * Accompagnants annoncés par l'adhérent au nom duquel on lit, ou `null` s'il n'est
   * pas inscrit — ce qui n'est pas la même chose que zéro, et décide du libellé du
   * bouton. Toujours `null` quand la lecture est faite sans adhérent.
   */
  myGuests: number | null;
}

/**
 * Les prochains rendez-vous de l'agenda du club.
 *
 * L'API ne rend que les événements publiés et à venir tant que l'appelant n'est pas
 * l'administration : le tri et le filtrage n'ont donc pas à être refaits ici.
 *
 * Comme pour les actualités, une API muette dégrade l'encart mais n'empêche pas
 * l'accueil de s'ouvrir — il porte aussi la cotisation et les raccourcis.
 */
export async function fetchUpcomingEvents(
  env: unknown,
  limit: number,
  memberId?: number,
  /** L'adresse de la session, jamais celle du navigateur : sert à savoir si le membre est inscrit à la soirée blackminton. */
  email?: string
): Promise<AgendaEvent[]> {
  try {
    const api = createApiClient(env as never);
    // `memberId` vient de la session, jamais du navigateur : c'est ce qui fait que
    // l'API peut répondre « voici où *tu* en es » sans qu'on puisse le demander pour
    // quelqu'un d'autre.
    const query = memberId ? `&memberId=${memberId}` : '';
    const res = await api.fetch(`http://localhost/events?limit=${limit}${query}`);
    if (!res.ok) return [];

    const json = (await res.json()) as { data?: AgendaEvent[] };
    const events = json.data ?? [];
    // Les inscrits d'une soirée blackminton vivent sur son portail, pas dans l'agenda : on
    // y lit leur nombre, que le portail tait sous son seuil (RF-BLK-001).
    const soiree = events.find((e) => e.category === 'blackminton');
    if (soiree) {
      const portail = await api.fetch('http://localhost/blackminton/portal/evening').catch(() => null);
      const evening = portail?.ok ? ((await portail.json()) as { data?: { eventId: number; playersCount: number | null } }).data : null;
      if (evening?.eventId === soiree.id) soiree.registrationCount = evening.playersCount ?? 0;
      // Inscrit : le bouton devient « Inscrit » et mène toujours au portail, où l'inscription se gère.
      if (email) {
        const mine = await api
          .fetch('http://localhost/blackminton/portal/registrations/mine', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ eventId: soiree.id, email }) })
          .catch(() => null);
        const data = mine?.ok ? ((await mine.json()) as { data?: { me: unknown | null } | null }).data : null;
        if (data?.me) soiree.myGuests = 0;
      }
    }
    return events;
  } catch {
    return [];
  }
}

/**
 * La date d'un rendez-vous, telle que le tiroir d'inscription la rappelle.
 *
 * Les dates sont stockées en heure locale **sans fuseau** : on les relit telles
 * quelles, comme `EventRow`. Les interpréter en UTC ferait reculer d'un jour tout
 * rendez-vous du soir.
 */
export function dateDuRendezVous(startsAt: string): string {
  const [date, heure = ''] = String(startsAt).split(/[T ]/);
  const [a, m, j] = date.split('-').map(Number);
  if (!a || !m || !j) return '';
  const libelle = new Intl.DateTimeFormat('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long'
  }).format(new Date(a, m - 1, j));
  const hhmm = heure.slice(0, 5);
  return hhmm && hhmm !== '00:00' ? `${libelle} à ${hhmm.replace(':', 'h')}` : libelle;
}
