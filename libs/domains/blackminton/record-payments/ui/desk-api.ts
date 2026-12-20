/** L'accueil écrit par le relais de son application (admin ou caisse), qui reçoit `{ action, eventId, ... }`. */

async function send(url: string, body: Record<string, unknown>): Promise<any> {
  const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const payload = (await response.json().catch(() => null)) as { success?: boolean; error?: string; data?: unknown } | null;
  if (!response.ok || !payload?.success) throw new Error(payload?.error ?? "L'opération a échoué.");
  return payload.data;
}

export const pay = (endpoint: string, eventId: number, playerIds: number[], method: 'cash' | 'sumup' | 'offered') =>
  send(endpoint, { action: 'pay', eventId, playerIds, method }) as Promise<{ collectedCents: number; skipped: string[] }>;

export const cancelPayment = (endpoint: string, eventId: number, paymentId: number) => send(endpoint, { action: 'cancelPayment', eventId, paymentId });
