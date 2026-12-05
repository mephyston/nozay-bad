import { describe, it, expect } from 'vitest';
import { effectifAvecRoles, journeesParEpoque } from './team-page-model';

const joueur = (licence: string, lastName: string, eloAverage: number | null) => ({
  licence,
  firstName: 'X',
  lastName,
  eloAverage
});

describe("effectif d'une équipe, côté adhérent", () => {
  const roster = [joueur('00000001', 'Fort', 1800), joueur('00000002', 'Moyen', 1200), joueur('00000003', 'Faible', 900)];

  it('place capitaine puis vice-capitaine en tête, avec leur mention, le reste par ELO', () => {
    const liste = effectifAvecRoles(roster, roster[2], roster[1]);
    expect(liste.map((m) => [m.joueur.lastName, m.role])).toEqual([
      ['Faible', 'Capitaine'],
      ['Moyen', 'Vice-capitaine'],
      ['Fort', null]
    ]);
    expect(liste.every((m) => !m.horsEffectif)).toBe(true);
  });

  it("garde un capitaine absent de l'effectif, signalé comme tel", () => {
    const coach = { licence: '09999999', firstName: 'Coach', lastName: 'Sansraquette' };
    const liste = effectifAvecRoles(roster, coach, null);
    expect(liste[0]).toEqual({ joueur: coach, role: 'Capitaine', horsEffectif: true });
    expect(liste).toHaveLength(4);
  });

  it('reconnaît la licence quel que soit son format', () => {
    const liste = effectifAvecRoles(roster, { licence: '1', firstName: 'X', lastName: 'Fort' }, null);
    expect(liste[0]).toMatchObject({ role: 'Capitaine', horsEffectif: false });
    expect(liste).toHaveLength(3);
  });

  it("ne compte pas deux fois une même personne nommée aux deux rôles", () => {
    const liste = effectifAvecRoles(roster, roster[0], roster[0]);
    expect(liste).toHaveLength(3);
    expect(liste[0].role).toBe('Capitaine');
  });
});

describe('calendrier : à venir et passées', () => {
  const j = (n: number, weekEnd: string, playedAt: string | null = null) => ({ number: n, weekEnd, playedAt });

  it("sépare au jour civil du club, la journée du jour restant à venir", () => {
    const { aVenir, passees } = journeesParEpoque(
      [j(1, '2026-10-04', '2026-10-02T20:00'), j(2, '2026-11-22', '2026-12-05T20:00'), j(3, '2026-12-13')],
      '2026-12-05'
    );
    expect(aVenir.map((d) => d.number)).toEqual([2, 3]);
    expect(passees.map((d) => d.number)).toEqual([1]);
  });

  it('se fie à la fin de semaine sans date saisie, et range les passées de la plus récente à la plus ancienne', () => {
    const { aVenir, passees } = journeesParEpoque(
      [j(1, '2026-10-04'), j(2, '2026-11-08'), j(3, '2026-12-06')],
      '2026-12-05'
    );
    expect(aVenir.map((d) => d.number)).toEqual([3]);
    expect(passees.map((d) => d.number)).toEqual([2, 1]);
  });
});
