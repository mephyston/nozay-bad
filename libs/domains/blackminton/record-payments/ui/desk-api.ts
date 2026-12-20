import { relayWrite } from '../../shared/relay-api';

export const pay = (endpoint: string, eventId: number, playerIds: number[], method: 'cash' | 'sumup' | 'offered') =>
  relayWrite<{ collectedCents: number; skipped: string[] }>(endpoint, { action: 'pay', eventId, playerIds, method });

export const cancelPayment = (endpoint: string, eventId: number, paymentId: number) => relayWrite(endpoint, { action: 'cancelPayment', eventId, paymentId });
