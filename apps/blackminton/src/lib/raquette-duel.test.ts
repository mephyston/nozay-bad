import { describe, it, expect } from 'vitest';
import { avancer, borner, DUEL, nouveauDuel, type Duel } from './raquette-duel';
import { filet, type Point } from './raquette-physique';

const T = { largeur: 1200, hauteur: 540 };
const IMMOBILE = { x: 0, y: 0 };
const LOIN = { x: -1000, y: -1000 }; // le joueur ne touche rien
const milieu = () => 0.5;
const jouer = (d: Duel, raquette: Point, images: number, jusqua?: Duel['evenement']) => {
  for (let i = 0; i < images; i++) {
    d = avancer(d, raquette, IMMOBILE, 1, T, milieu);
    if (jusqua && d.evenement === jusqua) break;
  }
  return d;
};

describe('le duel de l’affiche', () => {
  it('garde la raquette du joueur de son côté du filet', () => {
    expect(borner({ x: 900, y: 300 }, T).x).toBeLessThan(filet(T).x);
    expect(borner({ x: 100, y: 300 }, T).x).toBe(100);
  });

  it('donne le point à la machine quand le volant tombe côté joueur', () => {
    const d = jouer(nouveauDuel(T, 'joueur'), LOIN, 300, 'point');
    expect(d.point).toBe('machine');
    expect(d.score).toEqual({ joueur: 0, machine: 1 });
  });

  it('fait servir le gagnant du point, sans remettre le score à zéro', () => {
    let d = jouer(nouveauDuel(T, 'joueur'), LOIN, 300, 'point');
    d = jouer(d, LOIN, DUEL.pausePoint + 1);
    expect(d.arret).toBeNull();
    expect(d.pos.x).toBeGreaterThan(filet(T).x);
    expect(d.score.machine).toBe(1);
  });

  it('la machine renvoie son service par-dessus le filet', () => {
    const d = jouer(nouveauDuel(T, 'machine'), LOIN, 300, 'passage');
    expect(d.evenement).toBe('passage');
    expect(d.dernier).toBe('machine');
  });

  it('le joueur qui touche le volant le renvoie chez la machine', () => {
    const d0 = nouveauDuel(T, 'joueur');
    const d = avancer({ ...d0, pos: { x: 300, y: 400 } }, { x: 300, y: 410 }, IMMOBILE, 1, T, milieu);
    expect(d.evenement).toBe('frappe');
    expect(d.vit.x).toBeGreaterThan(0);
  });

  it('la machine ralentit à mesure que l’échange s’étire', () => {
    const d0 = { ...nouveauDuel(T, 'joueur'), pos: { x: 300, y: 100 }, vit: { x: 0, y: 0 } };
    const frais = avancer({ ...d0, machine: { x: 1100, y: 100 } }, LOIN, IMMOBILE, 1, T, milieu);
    const las = avancer({ ...d0, machine: { x: 1100, y: 100 }, echanges: 10 }, LOIN, IMMOBILE, 1, T, milieu);
    const pas = (d: Duel) => Math.hypot(d.machine.x - 1100, d.machine.y - 100);
    expect(pas(las)).toBeLessThan(pas(frais));
  });

  it('termine la partie au cinquième point, puis en relance une à zéro', () => {
    let d = jouer({ ...nouveauDuel(T, 'joueur'), score: { joueur: 0, machine: DUEL.pointsGagnants - 1 } }, LOIN, 300, 'point');
    expect(d.fin).toBe('machine');
    d = jouer(d, LOIN, DUEL.pauseFin + 1);
    expect(d.fin).toBeNull();
    expect(d.score).toEqual({ joueur: 0, machine: 0 });
  });
});
