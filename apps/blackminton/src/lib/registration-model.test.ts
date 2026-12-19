// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { emptyPlayer, missing, toPayload } from './registration-model';

describe('formulaire du portail', () => {
  it('demande le niveau pour le tournoi et une adresse pour un adulte ajouté', () => {
    expect(missing({ ...emptyPlayer('self'), firstName: 'Alice', lastName: 'M' })).toMatch(/niveau/);
    expect(missing({ ...emptyPlayer('adult'), firstName: 'Bruno', lastName: 'M', level: 'beginner' })).toMatch(/adresse/);
    expect(missing({ ...emptyPlayer('minor'), firstName: 'Chloé', lastName: 'M', formula: 'free_play' })).toBeNull();
  });

  it("n'envoie ni niveau pour le jeu libre, ni adresse pour un mineur", () => {
    const chloe = { ...emptyPlayer('minor'), firstName: ' Chloé ', lastName: 'M', formula: 'free_play' as const, level: 'confirmed' as const };
    expect(toPayload(chloe)).toEqual({ firstName: 'Chloé', lastName: 'M', formula: 'free_play', level: null, photoConsent: false, isMinor: true, email: null });
  });
});
