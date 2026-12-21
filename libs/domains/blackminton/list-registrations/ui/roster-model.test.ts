import { describe, it, expect } from 'vitest';
import { filterGroups, groupLabel, groupTotal, lines, SOLO, toLine } from './roster-model';
import type { RosterGroup, RosterPlayer } from '../dto';

const joueur = (o: Partial<RosterPlayer>): RosterPlayer => ({
  id: 1, firstName: 'Alice', lastName: 'Martin', email: 'alice@example.org', isMinor: false, formula: 'both', level: 'confirmed',
  teamId: null, photoConsent: false, priceCents: 800, registrantId: null, teamName: null, isCaptain: false, registeredAt: '',
  payment: { paidCents: 0, dueCents: 800, status: 'unpaid', payments: [] }, ...o
});

describe('modèle de la liste des inscrits', () => {
  const groupe: RosterGroup = {
    leadId: 1,
    players: [joueur({}), joueur({ id: 2, firstName: 'Léo', email: null, isMinor: true, formula: 'tournament', teamName: 'Éclairs', registrantId: 1 })],
    totalCents: 1300,
    dueCents: 1300
  };

  it("signale un joueur du tournoi sans équipe et nomme l'équipe des autres", () => {
    expect(toLine(groupe.players[0], groupe)).toMatchObject({ subtitle: "Les deux confirmé · en recherche d'équipe · pas de photo · alice@example.org", value: '8 €', valueCaption: 'à payer' });
    expect(toLine(groupe.players[1], groupe)).toMatchObject({ subtitle: 'Tournoi confirmé · Éclairs · pas de photo · mineur' });
  });

  it('une recherche sur un enfant rend tout son groupe, sans tenir compte des accents', () => {
    expect(filterGroups([groupe], 'leo')).toHaveLength(1);
    expect(filterGroups([groupe], 'zoé')).toHaveLength(0);
    expect(groupLabel([groupe], '1')).toBe("Groupe d'Alice · 2 joueurs");
    expect(groupLabel([{ ...groupe, players: [{ ...groupe.players[0], firstName: 'Marc' }, groupe.players[1]] }], '1')).toBe('Groupe de Marc · 2 joueurs');
    expect(groupLabel([{ ...groupe, players: [groupe.players[0]] }], SOLO)).toBe('Inscription individuelle');
  });

  it('réunit les inscriptions individuelles en une section, après les groupes, chacune ouvrant son propre accueil', () => {
    const seul = (id: number, dueCents: number): RosterGroup => ({ leadId: id, players: [joueur({ id })], totalCents: 800, dueCents });
    const groupes = [seul(7, 800), groupe, seul(9, 0)];
    const l = lines(groupes);
    expect(l.map((x) => [x.groupKey, x.leadId])).toEqual([['1', 1], ['1', 1], [SOLO, 7], [SOLO, 9]]);
    expect(groupLabel(groupes, SOLO)).toBe('Inscriptions individuelles · 2 joueurs');
    expect(groupTotal(groupes, SOLO)).toBe('8 € à encaisser');
  });
});
