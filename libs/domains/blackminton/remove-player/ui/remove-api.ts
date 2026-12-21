import { relayWrite } from '../../shared/relay-api';

/** Retirer un inscrit, par le relais de l'admin. */
export const removePlayer = (endpoint: string, eventId: number, playerId: number) => relayWrite(endpoint, { action: 'removePlayer', eventId, playerId });
