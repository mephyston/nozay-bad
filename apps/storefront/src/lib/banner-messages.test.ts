import { describe, expect, it } from 'vitest';
import type { MyFixture } from './my-fixtures';
import { buildBannerMessages, type BannerInput } from './banner-messages';

const TODAY = '2026-12-03';

const fixture = (extra: Partial<MyFixture> = {}): MyFixture => ({
  teamId: 3, teamName: 'XYZ-3', championshipLabel: 'Mixte', championshipShortLabel: 'ICD Mixte', divisionLabel: 'D2',
  dayNumber: 6, slot: 1, dayLabel: null, weekStart: '2026-12-07', weekEnd: '2026-12-13',
  date: null, dateSource: null, opponent: null, venue: null,
  selected: false, slotLabel: null, lineupStatus: null, lineupExists: false, viewerIsStaff: false, ...extra
});

const input = (extra: Partial<BannerInput> = {}): BannerInput => ({
  today: TODAY, myFixtures: [], membershipRemainingCents: 0, ordersToPay: [], birthdays: [], clubFixturesToday: 0, ...extra
});

describe('bandeau de messages', () => {
  it("ne dit rien quand il n'y a rien à dire", () => {
    expect(buildBannerMessages(input())).toEqual([]);
  });

  it('demande la date au capitaine une semaine avant, pas au joueur', () => {
    const [message] = buildBannerMessages(input({ myFixtures: [fixture({ viewerIsStaff: true })] }));
    expect(message).toMatchObject({ kind: 'captain', title: 'Date de rencontre à saisir', text: "XYZ-3 · J6 : la rencontre n'a pas encore de date dans l'application.", action: { href: '/equipes/3/journee/6' } });
    expect(buildBannerMessages(input({ myFixtures: [fixture()] }))).toEqual([]);
    expect(buildBannerMessages(input({ myFixtures: [fixture({ viewerIsStaff: true, weekStart: '2026-12-21' })] }))).toEqual([]);
  });

  it('réclame la composition au capitaine dans les deux jours', () => {
    const f = fixture({ viewerIsStaff: true, date: '2026-12-04T20:30', dateSource: 'captain', lineupStatus: 'draft' });
    expect(buildBannerMessages(input({ myFixtures: [f] }))[0]).toMatchObject({ title: 'Composition à valider', text: "XYZ-3 · J6 demain à 20 h 30 : la composition n'est pas encore validée." });
    expect(buildBannerMessages(input({ myFixtures: [{ ...f, lineupStatus: 'validated' }] }))).toEqual([]);
  });

  it('annonce sa sélection au joueur, sur une composition publiée seulement', () => {
    const f = fixture({ selected: true, slotLabel: 'SH2', lineupStatus: 'validated', date: '2026-12-09T20:00', dateSource: 'captain', opponent: 'Orsay 3' });
    expect(buildBannerMessages(input({ myFixtures: [f] }))[0]).toMatchObject({ title: 'Vous êtes aligné', text: 'En SH2 avec XYZ-3 contre Orsay 3, mercredi 9 décembre à 20 h.' });
    expect(buildBannerMessages(input({ myFixtures: [{ ...f, lineupStatus: 'draft' }] }))).toEqual([]);
  });

  it("rappelle ce qui reste à régler, et revient quand le montant change", () => {
    const [cotisation, commandes] = buildBannerMessages(input({ membershipRemainingCents: 4550, ordersToPay: [{ id: 7, totalAmountCents: 2500 }, { id: 9, totalAmountCents: 1000 }] }));
    expect(cotisation).toMatchObject({ title: 'Cotisation à régler', text: 'Il reste 45,50 € à régler sur votre cotisation.' });
    expect(commandes).toMatchObject({ title: 'Commandes à régler', text: '2 commandes sont à régler (35 €).' });
    expect(buildBannerMessages(input({ membershipRemainingCents: 2000 }))[0].id).not.toBe(cotisation.id);
  });

  it("range les messages du plus urgent au moins urgent", () => {
    const kinds = buildBannerMessages(
      input({
        birthdays: [{ name: 'Léa Martin', age: 12 }],
        clubFixturesToday: 2,
        membershipRemainingCents: 1000,
        myFixtures: [
          fixture({ teamId: 4, selected: true, lineupStatus: 'validated', date: '2026-12-05T14:00', dateSource: 'captain' }),
          fixture({ viewerIsStaff: true })
        ]
      })
    ).map((m) => m.kind);
    expect(kinds).toEqual(['captain', 'player', 'payment', 'birthday', 'club']);
  });

  it('souhaite les anniversaires et annonce les rencontres du jour, une fois par jour', () => {
    const messages = buildBannerMessages(input({ birthdays: [{ name: 'Léa Martin', age: 12 }, { name: 'Marc Petit', age: 40 }, { name: 'Zoé Roux', age: 1 }], clubFixturesToday: 1 }));
    expect(messages.map((m) => m.text)).toEqual(["Léa Martin (12 ans), Marc Petit (40 ans) et 1 autre fêtent leur anniversaire aujourd'hui.", "Une équipe du club joue aujourd'hui : venez l'encourager !"]);
    expect(messages[0]).toMatchObject({ title: 'Joyeux anniversaire !', action: { href: '#confettis' } });
    expect(buildBannerMessages(input({ birthdays: [{ name: 'Léa Martin', age: 1 }] }))[0].text).toBe("Léa Martin fête ses 1 an aujourd'hui.");
    expect(messages.map((m) => m.id)).toEqual(['birthdays:2026-12-03', 'match-day:2026-12-03']);
  });

  it('appelle les bénévoles du tournoi deux fois, à deux semaines puis à une semaine', () => {
    const tournoi = { id: 12, title: 'Tournoi du club', startsAt: '2026-12-12T08:00' };
    const [deuxSemaines] = buildBannerMessages(input({ today: '2026-11-30', tournaments: [tournoi] }));
    expect(deuxSemaines).toMatchObject({
      id: 'volunteer:12:J-14',
      kind: 'volunteer',
      title: 'Le tournoi a besoin de vous',
      action: { label: "Je m'inscris", href: '#inscription:12' }
    });
    expect(deuxSemaines.text).toContain('Tournoi du club, samedi 12 décembre à 8 h');
    expect(buildBannerMessages(input({ today: '2026-12-07', tournaments: [tournoi] }))[0].id).toBe('volunteer:12:J-7');
    expect(buildBannerMessages(input({ today: '2026-11-20', tournaments: [tournoi] }))).toEqual([]);
    expect(deuxSemaines).toMatchObject({ inBanner: true, persistent: true });
  });

  it("garde l'appel dans la cloche, point rouge allumé, jusqu'au jour du tournoi", () => {
    const tournoi = { id: 12, title: 'Tournoi du club', startsAt: '2026-12-12T08:00' };
    expect(buildBannerMessages(input({ today: '2026-12-12', tournaments: [tournoi] }))[0]).toMatchObject({ inBanner: false, persistent: true });
    expect(buildBannerMessages(input({ today: '2026-12-13', tournaments: [tournoi] }))).toEqual([]);
  });
});
