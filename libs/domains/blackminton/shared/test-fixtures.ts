import type { EventInfo } from './evening';
import { teamNameKey } from './teams';

/** Données de test communes aux tranches du portail : une soirée publiée, inscriptions ouvertes. */
export const EVENT: EventInfo = { id: 5, title: 'Soirée blackminton', startsAt: '2027-01-16T17:30', category: 'blackminton', status: 'published' };
export const NOW = new Date('2027-01-05T10:00:00Z');

/** Crée la soirée de `EVENT`, inscriptions ouvertes depuis le 1er janvier ; rend son id. */
export async function openRegistrations(d1: D1Database): Promise<number> {
  await d1
    .prepare("INSERT INTO blackminton_evenings (event_id, registration_opens_at, created_at, updated_at) VALUES (?, '2027-01-01T00:00', 0, 0)")
    .bind(EVENT.id)
    .run();
  const row = await d1.prepare('SELECT id FROM blackminton_evenings WHERE event_id = ?').bind(EVENT.id).first<{ id: number }>();
  return row!.id;
}

interface Fixture {
  first: string;
  email?: string | null;
  registrant?: number | null;
  minor?: boolean;
  formula?: 'free_play' | 'tournament' | 'both';
}

/** Inscrit un joueur sans passer par une tranche ; rend son id. */
export async function addPlayer(d1: D1Database, eveningId: number, f: Fixture): Promise<number> {
  const formula = f.formula ?? 'both';
  const res = await d1
    .prepare(
      `INSERT INTO blackminton_players (evening_id, registrant_id, first_name, last_name, email, is_minor, formula, level, created_at, updated_at)
       VALUES (?, ?, ?, 'Test', ?, ?, ?, ?, 0, 0)`
    )
    .bind(eveningId, f.registrant ?? null, f.first, f.minor ? null : (f.email ?? `${f.first.toLowerCase()}@example.org`), f.minor ? 1 : 0, formula, formula === 'free_play' ? null : 'beginner')
    .run();
  return Number(res.meta.last_row_id);
}

/** Crée une équipe et y place les joueurs donnés ; rend son id. */
export async function addTeam(d1: D1Database, eveningId: number, name: string, code: string, playerIds: number[] = [], captain: number | null = null): Promise<number> {
  const res = await d1
    .prepare('INSERT INTO blackminton_teams (evening_id, name, name_key, code, captain_player_id, created_at) VALUES (?, ?, ?, ?, ?, 0)')
    .bind(eveningId, name, teamNameKey(name), code, captain)
    .run();
  const teamId = Number(res.meta.last_row_id);
  for (const id of playerIds) await d1.prepare('UPDATE blackminton_players SET team_id = ? WHERE id = ?').bind(teamId, id).run();
  return teamId;
}

export async function teamOf(d1: D1Database, playerId: number): Promise<number | null> {
  return (await d1.prepare('SELECT team_id FROM blackminton_players WHERE id = ?').bind(playerId).first<{ team_id: number | null }>())?.team_id ?? null;
}
