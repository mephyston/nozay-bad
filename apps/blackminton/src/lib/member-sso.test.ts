import { describe, it, expect } from 'vitest';
import { newState, safeNext, sameState, STATE_PATTERN, storefrontPassUrl } from './member-sso';

describe("l'entrée par l'espace adhérent (RF-BLK-002)", () => {
  it("ne renvoie qu'à un chemin du portail", () => {
    expect(safeNext('/inscription')).toBe('/inscription');
    expect(safeNext('/tournoi?x=1')).toBe('/tournoi?x=1');
    for (const mauvais of ['//ailleurs.fr', 'https://ailleurs.fr', '/\\ailleurs.fr', 'javascript:alert(1)', '/connexion/adherent', null, '']) {
      expect(safeNext(mauvais)).toBe('/inscription');
    }
  });

  it("compare le jeton d'état en entier, et en tire un neuf à chaque départ", () => {
    const a = newState();
    expect(a).toMatch(STATE_PATTERN);
    expect(newState()).not.toBe(a);
    expect(sameState(a, a)).toBe(true);
    // Un autre dernier caractère que le sien : « x » tombait parfois sur le même.
    expect(sameState(a, `${a.slice(0, -1)}${a.endsWith('x') ? 'y' : 'x'}`)).toBe(false);
    expect(sameState(a, null)).toBe(false);
  });

  it("part vers l'espace adhérent avec l'état, le retour et le mode", () => {
    const url = new URL(storefrontPassUrl('https://my.exemple.fr', 's'.repeat(32), '/inscription', true));
    expect(url.origin + url.pathname).toBe('https://my.exemple.fr/passage-blackminton');
    expect(Object.fromEntries(url.searchParams)).toEqual({ state: 's'.repeat(32), next: '/inscription', silent: '1' });
  });
});
