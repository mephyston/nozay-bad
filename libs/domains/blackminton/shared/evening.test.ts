import { describe, it, expect } from 'vitest';
import { defaultClosesAt, parisNow, priceOf, registrationState } from './evening';

const PRICES = { freePlayPriceCents: 500, tournamentPriceCents: 500, bothPriceCents: 800 };
const EVENT = { startsAt: '2027-01-16T17:30', status: 'published' as const };

describe('règles de la soirée', () => {
  it('donne le prix de chaque formule', () => {
    expect(priceOf('free_play', PRICES)).toBe(500);
    expect(priceOf('tournament', PRICES)).toBe(500);
    expect(priceOf('both', PRICES)).toBe(800);
  });

  it('clôt par défaut la veille à 23h59, y compris un 1er du mois', () => {
    expect(defaultClosesAt('2027-01-16T17:30')).toBe('2027-01-15T23:59');
    expect(defaultClosesAt('2027-03-01T17:30')).toBe('2027-02-28T23:59');
  });

  it("n'ouvre rien tant que l'ouverture n'est pas réglée", () => {
    expect(registrationState({ registrationOpensAt: null, registrationClosesAt: null }, EVENT, '2027-01-05T10:00')).toBe('not_open');
  });

  it('suit ouverture et clôture', () => {
    const evening = { registrationOpensAt: '2027-01-02T00:00', registrationClosesAt: null };
    expect(registrationState(evening, EVENT, '2027-01-01T23:00')).toBe('not_open');
    expect(registrationState(evening, EVENT, '2027-01-15T23:59')).toBe('open');
    expect(registrationState(evening, EVENT, '2027-01-16T00:00')).toBe('closed');
  });

  it("n'ouvre rien sur un rendez-vous non publié ou annulé", () => {
    const evening = { registrationOpensAt: '2027-01-02T00:00', registrationClosesAt: null };
    expect(registrationState(evening, { ...EVENT, status: 'draft' }, '2027-01-05T10:00')).toBe('not_open');
    expect(registrationState(evening, { ...EVENT, status: 'cancelled' }, '2027-01-05T10:00')).toBe('not_open');
  });

  it("donne l'heure de Paris, hiver comme été", () => {
    expect(parisNow(new Date('2027-01-16T16:30:00Z'))).toBe('2027-01-16T17:30');
    expect(parisNow(new Date('2027-07-01T22:15:00Z'))).toBe('2027-07-02T00:15');
  });
});
