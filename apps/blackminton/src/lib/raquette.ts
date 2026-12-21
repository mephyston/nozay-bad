/**
 * Sur l'affiche, la souris devient une raquette : renvoyer le volant par-dessus le filet sans le
 * laisser tomber (règles dans raquette-physique.ts).
 * Seulement avec une souris (`pointer: fine`) et si le visiteur n'a pas demandé moins
 * d'animations : au doigt, il n'y a rien à suivre. L'animation s'arrête quand la souris quitte l'affiche.
 */
import { avancer, filet, servir, REGLAGES, type Jeu, type Point } from './raquette-physique';

const ROSE = '#ff2bd6';
const CYAN = '#00e5ff';
const TRAINEE = 350; // ms

export function lancerRaquette(canvas: HTMLCanvasElement): void {
  const hero = canvas.parentElement;
  const ctx = canvas.getContext('2d');
  const fine = matchMedia('(pointer: fine)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!fine || !hero || !ctx) return;

  let raquette: Point | null = null;
  let precedente: Point | null = null;
  let jeu: Jeu | null = null;
  let record = 0;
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

  const dessinerRaquette = (p: Point, penche: number) => {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(-0.5 + penche); // le manche part en bas à droite, comme tenu de la main droite
    ctx.shadowColor = CYAN;
    ctx.shadowBlur = 10;
    ctx.strokeStyle = CYAN;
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

  const dessinerScore = (j: Jeu) => {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f5f5f5';
    ctx.shadowColor = ROSE;
    ctx.shadowBlur = 12;
    ctx.font = '900 40px Montserrat Variable, system-ui, sans-serif';
    ctx.fillText(String(j.echanges), largeur / 2, 56);
    ctx.shadowBlur = 0;
    ctx.font = '600 12px Montserrat Variable, system-ui, sans-serif';
    ctx.fillStyle = 'rgb(255 255 255 / 0.7)';
    ctx.fillText(j.echanges > 1 ? 'ÉCHANGES' : 'ÉCHANGE', largeur / 2, 74);
    if (record > 0) ctx.fillText(`RECORD ${record}`, largeur / 2, 92);
    if (j.auSol !== null) {
      ctx.globalAlpha = 1 - j.auSol / REGLAGES.pauseFaute;
      ctx.fillStyle = ROSE;
      ctx.font = '900 28px Montserrat Variable, system-ui, sans-serif';
      ctx.fillText('FAUTE !', largeur / 2, 134);
    }
    ctx.restore();
  };

  const image = (now: number) => {
    const dt = Math.min(3, (now - avant) / (1000 / 60));
    avant = now;
    ctx.clearRect(0, 0, largeur, hauteur);
    if (!raquette || !jeu) { anime = false; return; }

    const elan = precedente ? { x: raquette.x - precedente.x, y: raquette.y - precedente.y } : { x: 0, y: 0 };
    precedente = raquette;
    if (!pause) {
      jeu = avancer(jeu, raquette, elan, dt, { largeur, hauteur });
      record = Math.max(record, jeu.echanges);
      if (jeu.auSol === null) trainee.push({ ...jeu.pos, t: now });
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
    if (!pause) dessinerRaquette(raquette, Math.max(-0.6, Math.min(0.6, elan.x * 0.04)));
    requestAnimationFrame(image);
  };

  taille();
  addEventListener('resize', taille);
  hero.classList.add('avec-raquette');
  hero.addEventListener('pointermove', (e) => {
    const r = hero.getBoundingClientRect();
    raquette = { x: e.clientX - r.left, y: e.clientY - r.top };
    jeu ??= servir(raquette, { largeur, hauteur });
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
