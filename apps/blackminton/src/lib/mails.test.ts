// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { addedMail, confirmationMail } from './mails';

const PIEGE = { firstName: '<img src=x onerror=alert(1)>', lastName: "O'Neil`", formula: 'both', priceCents: 800 };

describe('courriels du portail', () => {
  it("échappe tout ce qu'un inscrit a saisi", () => {
    const mails = [confirmationMail('Soirée <b>', [PIEGE], 1300, 'https://portail.example/inscription'), addedMail('Soirée', PIEGE.firstName, PIEGE, 'https://portail.example/inscription')];
    for (const m of mails) {
      expect(m.html).not.toContain('<img');
      expect(m.html).not.toMatch(/O'Neil`/);
    }
  });

  it("annonce le total de toute l'inscription, pas seulement des nouveaux joueurs", () => {
    expect(confirmationMail('Soirée', [PIEGE], 1300, 'https://p.example').text).toContain('À payer sur place : 13 €');
  });
});
