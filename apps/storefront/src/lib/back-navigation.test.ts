import { describe, expect, it } from 'vitest';
import { cameFromInsideApp } from './back-navigation';

const here = { origin: 'https://club.test', pathname: '/equipes/3/journee/4', search: '' } as Location;

describe('bouton retour', () => {
  it("recule dans l'historique quand on vient d'une autre page de l'espace adhérent", () => {
    expect(cameFromInsideApp('https://club.test/agenda?vue=interclubs', here)).toBe(true);
  });

  it('garde sa destination pour qui arrive de dehors, directement, ou depuis la même page', () => {
    expect(cameFromInsideApp('', here)).toBe(false);
    expect(cameFromInsideApp('https://mail.example.org/', here)).toBe(false);
    expect(cameFromInsideApp('https://club.test/equipes/3/journee/4', here)).toBe(false);
  });
});
