// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { dateHeure, euros, heure } from './format';

describe('formats du portail', () => {
  it('écrit dates, heures et montants à la française', () => {
    expect(dateHeure('2027-01-15T23:59')).toBe('vendredi 15 janvier 2027 à 23h59');
    expect(heure('17:30')).toBe('17h30');
    expect(euros(800)).toBe('8 €');
    expect(euros(750)).toBe('7,50 €');
  });
});
