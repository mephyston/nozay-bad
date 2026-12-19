import type { EveningSettingsLike } from './settings-model';

/** Enregistre un groupe de réglages par le relais de l'admin ; lève le message de refus. */
export async function saveEveningSettings(
  endpoint: string, eventId: number, changes: Record<string, unknown>
): Promise<EveningSettingsLike> {
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'settings', eventId, ...changes })
  });
  const payload = (await response.json().catch(() => null)) as { success?: boolean; error?: string; data?: EveningSettingsLike } | null;
  if (!response.ok || !payload?.success) throw new Error(payload?.error ?? "L'enregistrement a échoué.");
  return payload.data as EveningSettingsLike;
}
