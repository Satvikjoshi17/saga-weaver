export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  gravity: number;
  // Optional quadratic Bezier arc mode for ink-swap trails
  arc?: {
    startX: number;
    startY: number;
    ctrlX: number;
    ctrlY: number;
    endX: number;
    endY: number;
  };
}

export interface FloatingBanner {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface ParticleSystem {
  particles: Particle[];
  banners: FloatingBanner[];
}

export function createParticleSystem(): ParticleSystem {
  return {
    particles: [],
    banners: [],
  };
}

export function spawnBurst(
  sys: ParticleSystem,
  x: number,
  y: number,
  color: string,
  count = 14,
  speed = 130,
  size = 4,
  gravity = 180,
): void {
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
    const mag = speed * (0.45 + Math.random() * 0.75);
    const maxLife = 0.35 + Math.random() * 0.35;
    sys.particles.push({
      x,
      y,
      vx: Math.cos(angle) * mag,
      vy: Math.sin(angle) * mag,
      size: size * (0.7 + Math.random() * 0.6),
      color,
      alpha: 1,
      life: maxLife,
      maxLife,
      gravity,
    });
  }
}

export function spawnInkArc(
  sys: ParticleSystem,
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  colorA: string,
  colorB: string,
): void {
  // Endpoint ink-splatter bursts
  spawnBurst(sys, fromX, fromY, colorA, 12, 110, 4, 140);
  spawnBurst(sys, toX, toY, colorB, 12, 110, 4, 140);

  const midX = (fromX + toX) / 2;
  const dist = Math.hypot(toX - fromX, toY - fromY);
  const arcHeight = Math.min(120, Math.max(45, dist * 0.32));
  const ctrlY = Math.min(fromY, toY) - arcHeight;

  // Forward arc A -> B
  const count = 18;
  for (let i = 0; i < count; i++) {
    const delayRatio = i * 0.018;
    const maxLife = 0.42 + delayRatio;
    sys.particles.push({
      x: fromX,
      y: fromY,
      vx: 0,
      vy: 0,
      size: 5 - (i % 3),
      color: i % 2 === 0 ? colorA : '#1f140a',
      alpha: 1,
      life: maxLife,
      maxLife,
      gravity: 0,
      arc: {
        startX: fromX,
        startY: fromY,
        ctrlX: midX + (Math.random() - 0.5) * 24,
        ctrlY: ctrlY + (Math.random() - 0.5) * 18,
        endX: toX,
        endY: toY,
      },
    });
  }

  // Return arc B -> A
  for (let i = 0; i < 12; i++) {
    const maxLife = 0.42 + i * 0.02;
    sys.particles.push({
      x: toX,
      y: toY,
      vx: 0,
      vy: 0,
      size: 4,
      color: i % 2 === 0 ? colorB : '#f59e0b',
      alpha: 1,
      life: maxLife,
      maxLife,
      gravity: 0,
      arc: {
        startX: toX,
        startY: toY,
        ctrlX: midX + (Math.random() - 0.5) * 24,
        ctrlY: ctrlY - 14,
        endX: fromX,
        endY: fromY,
      },
    });
  }
}

export function spawnFloatingBanner(
  sys: ParticleSystem,
  x: number,
  y: number,
  text: string,
  color = '#f59e0b',
  duration = 1.4,
): void {
  sys.banners.push({
    x,
    y,
    text,
    color,
    life: duration,
    maxLife: duration,
  });
}

export function updateParticleSystem(sys: ParticleSystem, dt: number): void {
  for (let i = sys.particles.length - 1; i >= 0; i--) {
    const p = sys.particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      sys.particles.splice(i, 1);
      continue;
    }

    const progress = 1 - p.life / p.maxLife;
    p.alpha = Math.max(0, 1 - progress * progress);

    if (p.arc) {
      const t = Math.min(1, progress * 1.15);
      const omt = 1 - t;
      p.x = omt * omt * p.arc.startX + 2 * omt * t * p.arc.ctrlX + t * t * p.arc.endX;
      p.y = omt * omt * p.arc.startY + 2 * omt * t * p.arc.ctrlY + t * t * p.arc.endY;
    } else {
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  for (let i = sys.banners.length - 1; i >= 0; i--) {
    const b = sys.banners[i];
    b.life -= dt;
    b.y -= 24 * dt;
    if (b.life <= 0) {
      sys.banners.splice(i, 1);
    }
  }
}

export function renderParticleSystem(
  ctx: CanvasRenderingContext2D,
  sys: ParticleSystem,
): void {
  for (const p of sys.particles) {
    ctx.save();
    ctx.globalAlpha = p.alpha;
    ctx.fillStyle = p.color;
    const half = Math.max(1, Math.round(p.size / 2));
    ctx.fillRect(Math.round(p.x - half), Math.round(p.y - half), Math.round(p.size), Math.round(p.size));
    ctx.restore();
  }

  for (const b of sys.banners) {
    const alpha = Math.min(1, (b.life / b.maxLife) * 1.5);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#0e0b16';
    ctx.fillText(b.text, Math.round(b.x) + 1, Math.round(b.y) + 1);
    ctx.fillStyle = b.color;
    ctx.fillText(b.text, Math.round(b.x), Math.round(b.y));
    ctx.restore();
  }
}
