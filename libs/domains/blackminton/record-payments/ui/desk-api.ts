import { relayWrite } from '../../shared/relay-api';

type Encaissement = { collectedCents: number; skipped: string[] };

/** En espèces : le relais de l'admin n'envoie jamais SumUp, réservé à l'application caisse. */
export const pay = (endpoint: string, eventId: number, playerIds: number[]) => relayWrite<Encaissement>(endpoint, { action: 'pay', eventId, playerIds });

export const offer = (endpoint: string, eventId: number, playerIds: number[]) => relayWrite<Encaissement>(endpoint, { action: 'offer', eventId, playerIds });

export const cancelPayment = (endpoint: string, eventId: number, paymentId: number) => relayWrite(endpoint, { action: 'cancelPayment', eventId, paymentId });
