import { describe, it, expect } from 'vitest';
import { filet, frapper, prevoir, REGLAGES, voler, type Point } from './raquette-physique';

const T = { largeur: 1200, hauteur: 540 };
const IMMOBILE = { x: 0, y: 0 };
/** Fait voler le volant jusqu'à un événement (ou `images` images). */
const vol = (pos: Point, vit: Point, jusqua: 'passage' | 'filet' | 'sol', images = 400) => {
  for (let i = 0; i < images; i++) {
    const v = voler(pos, vit, 1, T);
    if (v.evenement === jusqua) return v;
    ({ pos, vit } = v);
  }
  return null;
};

describe('le vol du volant', () => {
  it('une frappe part en cloche vers le côté demandé', () => {
    const droite = frapper(true, 400, IMMOBILE);
    expect(droite.x).toBeGreaterThan(0);
    expect(droite.y).toBeLessThan(0);
    expect(frapper(false, 400, IMMOBILE).x).toBeLessThan(0);
  });

  it('un geste vif frappe plus fort', () => {
    expect(frapper(true, 400, { x: 20, y: -10 }).x).toBeGreaterThan(frapper(true, 400, IMMOBILE).x);
  });

  it('une frappe ordinaire, même du fond du terrain, passe le filet', () => {
    const f = filet(T);
    for (const x of [20, 300, 560]) {
      expect(vol({ x, y: 450 }, frapper(true, f.x - x + REGLAGES.depasseFilet, IMMOBILE), 'passage')).not.toBeNull();
    }
  });

  it('un volant trop bas s’arrête dans le filet', () => {
    const f = filet(T);
    const v = vol({ x: f.x - 10, y: f.haut + 50 }, { x: 15, y: 0 }, 'filet', 5);
    expect(v?.pos.x).toBeLessThan(f.x);
  });

  it('touche le sol au bas de l’affiche', () => {
    expect(vol({ x: 300, y: 500 }, IMMOBILE, 'sol')?.pos.y).toBe(T.hauteur);
  });

  it('rebondit sur les bords au lieu de sortir', () => {
    const v = voler({ x: 5, y: 200 }, { x: -20, y: 0 }, 1, T);
    expect(v.pos.x).toBe(0);
    expect(v.vit.x).toBeGreaterThan(0);
  });

  it('prévoit où le volant redescendra', () => {
    const vit = frapper(true, 450, IMMOBILE);
    const prevu = prevoir({ x: 300, y: 450 }, vit, 400, T);
    expect(prevu.x).toBeGreaterThan(filet(T).x);
    expect(prevu.y).toBeGreaterThanOrEqual(400);
  });
});
