import { describe, it, expect } from 'vitest';
import { dateHeure, htmlVersTexte, resumes, texteVersHtml, type EveningSettingsLike } from './settings-model';

const S: EveningSettingsLike = {
  freePlayPriceCents: 500, tournamentPriceCents: 500, bothPriceCents: 800,
  freePlayStartsAt: '17:30', freePlayEndsAt: '20:00', tournamentStartsAt: '20:00', tournamentEndsAt: '22:30', finalsAt: null,
  registrationOpensAt: null, registrationClosesAt: null, effectiveClosesAt: '2027-01-15T23:59', registrationState: 'not_open',
  onsiteLimitAt: '19:45', courts: 7, matchMinutes: 12, revenueCategoryId: 3, rulesHtml: null
};

describe('écran des réglages de la soirée', () => {
  it('résume chaque groupe en une phrase', () => {
    const lignes = resumes(S, [{ id: 3, name: 'Blackminton' }]);
    expect(lignes.map((l) => l.subtitle.replace(/[\u00a0\u202f]/g, ' '))).toEqual([
      'Jeu libre 5 € · Tournoi 5 € · Les deux 8 €',
      'Jeu libre 17 h 30–20 h · Tournoi 20 h–22 h 30',
      'Pas encore ouvertes · clôture le 15/01 à 23 h 59',
      "Inscriptions sur place jusqu'à 19 h 45 · 7 terrains · matchs de 12 min",
      'Recettes en « Blackminton »',
      'À rédiger : les joueurs les acceptent en s’inscrivant'
    ]);
  });

  it('écrit une date-heure de l’agenda à la française', () => {
    expect(dateHeure('2027-01-02T08:00')).toBe('02/01 à 08 h');
  });

  it('fait l’aller-retour du règlement entre texte et HTML', () => {
    const texte = 'Matchs en 21 points.\nRelais tous les 7.\n\nTenue fluo <conseillée> & bienvenue';
    const html = texteVersHtml(texte)!;
    expect(html).toBe('<p>Matchs en 21 points.<br>Relais tous les 7.</p><p>Tenue fluo &lt;conseillée&gt; &amp; bienvenue</p>');
    expect(htmlVersTexte(html)).toBe(texte);
    expect(texteVersHtml('  \n ')).toBeNull();
  });
});
