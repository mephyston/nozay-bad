/**
 * Sur l'affiche, la souris devient une raquette pour un duel contre la machine, en 5 points
 * (règles dans raquette-duel.ts, vol du volant dans raquette-physique.ts).
 * Seulement avec une souris (`pointer: fine`) et si le visiteur n'a pas demandé moins
 * d'animations : au doigt, il n'y a rien à suivre. L'animation s'arrête quand la souris quitte l'affiche.
 */
import { avancer, borner, DUEL, nouveauDuel, type Duel } from './raquette-duel';
import { filet, type Point } from './raquette-physique';

const ROSE = '#ff2bd6';
const CYAN = '#00e5ff';
const VERT = '#b6ff00';
const POLICE = 'Montserrat Variable, system-ui, sans-serif';
const TRAINEE = 350; // ms

export function lancerRaquette(canvas: HTMLCanvasElement): void {
  const hero = canvas.parentElement;
  const ctx = canvas.getContext('2d');
  const fine = matchMedia('(pointer: fine)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!fine || !hero || !ctx) return;

  let raquette: Point | null = null;
  let precedente: Point | null = null;
  let jeu: Duel | null = null;
  let trainee: { x: number; y: number; t: number }[] = [];
  let anime = false;
  /** Sur un lien ou un bouton de l'affiche, le jeu s'arrête : on vient pour cliquer, pas pour jouer. */
  let pause = false;
  let avant = 0;
  let largeur = 0;
  let hauteur = 0;

  const taille = () => {
    const r = hero.getBoundingClientRect();
    largeur = r.width;
    hauteur = r.height;
    canvas.width = r.width * devicePixelRatio;
    canvas.height = r.height * devicePixelRatio;
    ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
  };

  /** `gauche` : la raquette de la machine, manche vers la gauche, en vert. */
  const dessinerRaquette = (p: Point, penche: number, gauche = false) => {
    const couleur = gauche ? VERT : CYAN;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate((gauche ? 0.5 : -0.5) + penche); // le manche part vers le bas, côté extérieur du terrain
    ctx.shadowColor = couleur;
    ctx.shadowBlur = 10;
    ctx.strokeStyle = couleur;
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(0, 0, 17, 22, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 0.7;
    ctx.globalAlpha = 0.6;
    ctx.beginPath();
    for (let i = -12; i <= 12; i += 6) { ctx.moveTo(i, -Math.sqrt(1 - (i / 17) ** 2) * 22); ctx.lineTo(i, Math.sqrt(1 - (i / 17) ** 2) * 22); }
    for (let j = -16; j <= 16; j += 6) { ctx.moveTo(-Math.sqrt(1 - (j / 22) ** 2) * 17, j); ctx.lineTo(Math.sqrt(1 - (j / 22) ** 2) * 17, j); }
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, 22); ctx.lineTo(0, 44); ctx.stroke();
    ctx.lineWidth = 5.5;
    ctx.strokeStyle = ROSE;
    ctx.beginPath(); ctx.moveTo(0, 44); ctx.lineTo(0, 62); ctx.stroke();
    ctx.restore();
  };

  const dessinerVolant = (p: Point, angle: number) => {
    ctx.save();
    ctx.translate(p.x, p.y);
    // Le bouchon devant, les plumes derrière : le volant vole dans le sens de sa course.
    ctx.rotate(angle + Math.PI / 2);
    ctx.shadowColor = ROSE;
    ctx.shadowBlur = 12;
    ctx.strokeStyle = '#f5f5f5';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-4, 4); ctx.lineTo(-11, 26); ctx.lineTo(11, 26); ctx.lineTo(4, 4);
    ctx.moveTo(-5, 26); ctx.lineTo(-2, 5); ctx.moveTo(0, 26); ctx.lineTo(0, 5); ctx.moveTo(5, 26); ctx.lineTo(2, 5);
    ctx.stroke();
    ctx.fillStyle = ROSE;
    ctx.beginPath(); ctx.arc(0, 0, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  };

  const dessinerFilet = () => {
    const f = filet({ largeur, hauteur });
    ctx.save();
    ctx.strokeStyle = 'rgb(255 255 255 / 0.35)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    for (let y = f.haut; y < hauteur; y += 8) { ctx.moveTo(f.x - 5, y); ctx.lineTo(f.x + 5, y); }
    ctx.moveTo(f.x - 5, f.haut); ctx.lineTo(f.x - 5, hauteur); ctx.moveTo(f.x + 5, f.haut); ctx.lineTo(f.x + 5, hauteur);
    ctx.stroke();
    // La bande blanche du haut du filet, et le sol, en néon discret.
    ctx.shadowColor = CYAN;
    ctx.shadowBlur = 8;
    ctx.strokeStyle = '#f5f5f5';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(f.x - 6, f.haut); ctx.lineTo(f.x + 6, f.haut); ctx.stroke();
    ctx.strokeStyle = 'rgb(0 229 255 / 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, hauteur - 1); ctx.lineTo(largeur, hauteur - 1); ctx.stroke();
    ctx.restore();
  };

  const texte = (t: string, x: number, y: number, taillePx: number, couleur: string, lueur?: string) => {
    ctx.font = `900 ${taillePx}px ${POLICE}`;
    ctx.fillStyle = couleur;
    ctx.shadowColor = lueur ?? 'transparent';
    ctx.shadowBlur = lueur ? 12 : 0;
    ctx.fillText(t, x, y);
  };

  const dessinerScore = (d: Duel) => {
    const m = largeur / 2;
    ctx.save();
    ctx.textAlign = 'center';
    texte(`${d.score.joueur}`, m - 44, 58, 40, '#f5f5f5', CYAN);
    texte('–', m, 56, 28, 'rgb(255 255 255 / 0.6)');
    texte(`${d.score.machine}`, m + 44, 58, 40, '#f5f5f5', VERT);
    texte('VOUS', m - 44, 76, 11, 'rgb(255 255 255 / 0.7)');
    texte('MACHINE', m + 44, 76, 11, 'rgb(255 255 255 / 0.7)');
    if (d.arret !== null && d.point) {
      const duree = d.fin ? DUEL.pauseFin : DUEL.pausePoint;
      ctx.globalAlpha = Math.max(0, 1 - d.arret / duree);
      const gagne = (d.fin ?? d.point) === 'joueur';
      const message = d.fin ? (gagne ? 'GAGNÉ !' : 'PERDU…') : gagne ? 'POINT !' : 'RATÉ';
      texte(message, m, 124, d.fin ? 36 : 26, gagne ? ROSE : VERT, gagne ? ROSE : VERT);
      if (d.fin) texte('Nouvelle partie…', m, 148, 12, 'rgb(255 255 255 / 0.7)');
    } else if (d.score.joueur + d.score.machine === 0 && d.echanges === 0) {
      texte('Premier à 5 points', m, 100, 12, 'rgb(255 255 255 / 0.7)');
    }
    ctx.restore();
  };

  const image = (now: number) => {
    const dt = Math.min(3, (now - avant) / (1000 / 60));
    avant = now;
    ctx.clearRect(0, 0, largeur, hauteur);
    if (!raquette || !jeu) { anime = false; return; }

    const terrain = { largeur, hauteur };
    const elan = precedente ? { x: raquette.x - precedente.x, y: raquette.y - precedente.y } : { x: 0, y: 0 };
    precedente = raquette;
    if (!pause) {
      jeu = avancer(jeu, raquette, elan, dt, terrain, Math.random);
      if (jeu.arret === null) trainee.push({ ...jeu.pos, t: now });
    }
    trainee = trainee.filter((p) => now - p.t < TRAINEE);

    dessinerFilet();
    dessinerScore(jeu);
    ctx.lineCap = 'round';
    ctx.shadowColor = CYAN;
    ctx.shadowBlur = 14;
    for (let i = 1; i < trainee.length; i++) {
      const vie = 1 - (now - trainee[i].t) / TRAINEE;
      ctx.strokeStyle = `rgb(0 229 255 / ${vie})`;
      ctx.lineWidth = 1 + 4 * vie;
      ctx.beginPath(); ctx.moveTo(trainee[i - 1].x, trainee[i - 1].y); ctx.lineTo(trainee[i].x, trainee[i].y); ctx.stroke();
    }
    ctx.shadowBlur = 0;

    const v = jeu.vit;
    // Au sol, le volant repose bouchon en bas.
    dessinerVolant(jeu.pos, Math.hypot(v.x, v.y) > 0.3 ? Math.atan2(v.y, v.x) : Math.PI / 2);
    dessinerRaquette(jeu.machine, 0, true);
    if (!pause) dessinerRaquette(borner(raquette, terrain), Math.max(-0.6, Math.min(0.6, elan.x * 0.04)));
    requestAnimationFrame(image);
  };

  taille();
  addEventListener('resize', taille);
  hero.classList.add('avec-raquette');
  hero.addEventListener('pointermove', (e) => {
    const r = hero.getBoundingClientRect();
    raquette = { x: e.clientX - r.left, y: e.clientY - r.top };
    jeu ??= nouveauDuel({ largeur, hauteur });
    if (!anime) { anime = true; avant = performance.now(); requestAnimationFrame(image); }
  });
  hero.addEventListener('pointerover', (e) => {
    pause = e.target instanceof Element && e.target.closest('a, button') !== null;
  });
  hero.addEventListener('pointerleave', () => {
    raquette = precedente = jeu = null;
    trainee = [];
  });
}
