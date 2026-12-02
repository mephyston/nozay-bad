/**
 * Une explosion de confettis sur tout l'écran, pour un anniversaire.
 *
 * Écrite ici plutôt que tirée d'une bibliothèque : une toile, quelques centaines de
 * rectangles soumis à la pesanteur, trois secondes — pas de quoi ajouter une dépendance au
 * bundle de chaque page. La toile ne capte aucun clic et disparaît d'elle-même ; rien ne
 * part pour qui a demandé à son système de réduire les animations.
 */

const COLORS = ['#f97316', '#eab308', '#22c55e', '#06b6d4', '#3b82f6', '#a855f7', '#ec4899', '#ef4444'];
const DURATION = 3200;

interface Piece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  spin: number;
  width: number;
  height: number;
  color: string;
}

export function burstConfetti(origin: { x: number; y: number } = { x: 0.5, y: 0.9 }): void {
  if (typeof window === 'undefined') return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  Object.assign(canvas.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', zIndex: '60' });
  document.body.appendChild(canvas);
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = window.innerWidth * ratio;
  canvas.height = window.innerHeight * ratio;
  const context = canvas.getContext('2d');
  if (!context) {
    canvas.remove();
    return;
  }
  context.scale(ratio, ratio);

  const width = window.innerWidth;
  const height = window.innerHeight;
  // Deux gerbes, de part et d'autre de l'origine, lancées vers le haut.
  const pieces: Piece[] = Array.from({ length: 220 }, (_, i) => {
    const side = i % 2 === 0 ? -1 : 1;
    const angle = -Math.PI / 2 + side * (0.15 + Math.random() * 0.55);
    const speed = 9 + Math.random() * 11;
    return {
      x: origin.x * width,
      y: origin.y * height,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      angle: Math.random() * Math.PI,
      spin: (Math.random() - 0.5) * 0.4,
      width: 6 + Math.random() * 6,
      height: 3 + Math.random() * 4,
      color: COLORS[i % COLORS.length]
    };
  });

  const start = performance.now();
  const frame = (now: number) => {
    const elapsed = now - start;
    context.clearRect(0, 0, width, height);
    context.globalAlpha = Math.max(0, 1 - Math.max(0, elapsed - DURATION * 0.7) / (DURATION * 0.3));
    for (const p of pieces) {
      p.vy += 0.32;
      p.vx *= 0.985;
      p.vy *= 0.985;
      p.x += p.vx;
      p.y += p.vy;
      p.angle += p.spin;
      context.save();
      context.translate(p.x, p.y);
      context.rotate(p.angle);
      context.fillStyle = p.color;
      context.fillRect(-p.width / 2, -p.height / 2, p.width, p.height * Math.abs(Math.cos(p.angle * 2)));
      context.restore();
    }
    if (elapsed < DURATION) requestAnimationFrame(frame);
    else canvas.remove();
  };
  requestAnimationFrame(frame);
}
