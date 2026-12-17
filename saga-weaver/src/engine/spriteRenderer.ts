import { TAG_RULES } from '../data/tagRules';
import type { EntityState, HeroState, SteamCloud, WordTag } from '../types/game';
import {
  ELEMENTAL_PROXIMITY_RADIUS,
  hasTag,
} from './chainReactions';
import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  WALL_THICKNESS,
  getEntityScale,
  getScaledSize,
  type PhysicsWorldState,
} from './physics';

export interface DebugRenderStats {
  fps: number;
  accumulator: number;
  particleCount: number;
}

function drawDungeonBackground(ctx: CanvasRenderingContext2D): void {
  // Base dungeon floor
  ctx.fillStyle = '#251f33';
  ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

  // Subtle 32x32 tile grid
  ctx.strokeStyle = '#2f2840';
  ctx.lineWidth = 1;
  for (let x = WALL_THICKNESS; x < ARENA_WIDTH - WALL_THICKNESS; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x + 0.5, WALL_THICKNESS);
    ctx.lineTo(x + 0.5, ARENA_HEIGHT - WALL_THICKNESS);
    ctx.stroke();
  }
  for (let y = WALL_THICKNESS; y < ARENA_HEIGHT - WALL_THICKNESS; y += 32) {
    ctx.beginPath();
    ctx.moveTo(WALL_THICKNESS, y + 0.5);
    ctx.lineTo(ARENA_WIDTH - WALL_THICKNESS, y + 0.5);
    ctx.stroke();
  }

  // Outer stone walls
  ctx.fillStyle = '#473b61';
  ctx.fillRect(0, 0, ARENA_WIDTH, WALL_THICKNESS);
  ctx.fillRect(0, ARENA_HEIGHT - WALL_THICKNESS, ARENA_WIDTH, WALL_THICKNESS);
  ctx.fillRect(0, 0, WALL_THICKNESS, ARENA_HEIGHT);
  ctx.fillRect(ARENA_WIDTH - WALL_THICKNESS, 0, WALL_THICKNESS, ARENA_HEIGHT);

  // Stone brick mortar lines
  ctx.fillStyle = '#332948';
  for (let x = 0; x < ARENA_WIDTH; x += 32) {
    ctx.fillRect(x, 0, 2, WALL_THICKNESS);
    ctx.fillRect(x + 16, ARENA_HEIGHT - WALL_THICKNESS, 2, WALL_THICKNESS);
  }
  for (let y = 0; y < ARENA_HEIGHT; y += 32) {
    ctx.fillRect(0, y, WALL_THICKNESS, 2);
    ctx.fillRect(ARENA_WIDTH - WALL_THICKNESS, y + 16, WALL_THICKNESS, 2);
  }

  // Inner wall bevel highlight
  ctx.strokeStyle = '#605182';
  ctx.lineWidth = 2;
  ctx.strokeRect(
    WALL_THICKNESS,
    WALL_THICKNESS,
    ARENA_WIDTH - WALL_THICKNESS * 2,
    ARENA_HEIGHT - WALL_THICKNESS * 2,
  );
}

function drawGroundShadow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  z: number,
): void {
  const shrink = Math.max(0.45, 1 - z / 140);
  ctx.save();
  ctx.globalAlpha = 0.35 * shrink;
  ctx.fillStyle = '#090610';
  ctx.beginPath();
  ctx.ellipse(
    Math.round(x),
    Math.round(y + w * 0.32),
    Math.round(w * 0.45 * shrink),
    Math.round(w * 0.18 * shrink),
    0,
    0,
    Math.PI * 2,
  );
  ctx.fill();
  ctx.restore();
}

function drawHeroSprite(
  ctx: CanvasRenderingContext2D,
  hero: HeroState,
  time: number,
): void {
  const speed = Math.hypot(hero.vx, hero.vy);
  const walkBob = speed > 15 && hero.z <= 1 ? Math.sin(time * 14) * 2 : 0;
  const capeWave = Math.sin(time * (speed > 20 ? 14 : 4)) * (speed > 20 ? 4 : 2);

  ctx.save();
  ctx.translate(Math.round(hero.x), Math.round(hero.y - hero.z + walkBob));
  const scale = getEntityScale(hero);
  ctx.scale(hero.facing * scale * hero.squashX, scale * hero.squashY);

  if (hasTag(hero, 'SHADOW')) {
    ctx.globalAlpha = 0.45;
  } else if (hero.invulnTimer > 0 && Math.floor(time * 16) % 2 === 0) {
    ctx.globalAlpha = 0.5;
  }

  // Animated Cape (behind hero)
  ctx.fillStyle = hasTag(hero, 'OPEN') ? '#eab308' : '#b91c1c';
  ctx.fillRect(-12, -6, 7, 14);
  ctx.fillRect(-15, -2 + Math.round(capeWave * 0.5), 5, 11);
  ctx.fillRect(-17, 3 + Math.round(capeWave), 4, 6);

  // Boots
  const step = speed > 15 ? Math.sin(time * 16) * 2 : 0;
  ctx.fillStyle = '#3f2e21';
  ctx.fillRect(-6, 9 + Math.round(step), 5, 5);
  ctx.fillRect(2, 9 - Math.round(step), 5, 5);

  // Tunic / Armor
  ctx.fillStyle = hasTag(hero, 'FIRE')
    ? '#f59e0b'
    : hasTag(hero, 'ICE')
      ? '#06b6d4'
      : '#3b82f6';
  ctx.fillRect(-7, -4, 14, 14);
  // Belt
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(-7, 4, 14, 2);

  // Head / Helmet
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(-6, -13, 12, 10);
  // Visor
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(-2, -10, 7, 3);
  // Plume
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(-3, -16, 6, 3);

  // Sword glint
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(7, -3, 3, 10);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(6, 3, 5, 2);

  ctx.restore();
}

function drawDragonSprite(
  ctx: CanvasRenderingContext2D,
  entity: EntityState,
  time: number,
): void {
  const wingFlap = Math.sin(time * 7) * 5;
  ctx.save();
  ctx.translate(Math.round(entity.x), Math.round(entity.y - entity.z));
  const scale = getEntityScale(entity);
  ctx.scale(entity.facing * scale * entity.squashX, scale * entity.squashY);
  if (hasTag(entity, 'SHADOW')) ctx.globalAlpha = 0.45;

  const bodyColor = hasTag(entity, 'ICE')
    ? '#06b6d4'
    : hasTag(entity, 'FRIENDLY')
      ? '#22c55e'
      : '#dc2626';

  // Wings
  ctx.fillStyle = '#7f1d1d';
  ctx.fillRect(-16, -18 + Math.round(wingFlap), 14, 12);
  ctx.fillRect(-12, -22 + Math.round(wingFlap), 8, 6);

  // Tail
  ctx.fillStyle = bodyColor;
  ctx.fillRect(-22, 4, 10, 5);
  ctx.fillRect(-26, 1, 5, 4);

  // Body
  ctx.fillStyle = bodyColor;
  ctx.fillRect(-12, -6, 22, 18);
  // Belly scales
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(-6, 0, 12, 11);

  // Head & Horns
  ctx.fillStyle = bodyColor;
  ctx.fillRect(6, -16, 14, 12);
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(4, -20, 4, 5);
  ctx.fillRect(10, -20, 4, 5);
  // Glowing eye
  ctx.fillStyle = '#fde047';
  ctx.fillRect(14, -13, 3, 3);

  ctx.restore();
}

function drawGuardSprite(
  ctx: CanvasRenderingContext2D,
  entity: EntityState,
  time: number,
): void {
  const bob = Math.sin(time * 6) * 1;
  ctx.save();
  ctx.translate(Math.round(entity.x), Math.round(entity.y - entity.z + bob));
  const scale = getEntityScale(entity);
  ctx.scale(entity.facing * scale * entity.squashX, scale * entity.squashY);
  if (hasTag(entity, 'SHADOW')) ctx.globalAlpha = 0.45;

  // Armor body
  ctx.fillStyle = hasTag(entity, 'FRIENDLY') ? '#16a34a' : '#64748b';
  ctx.fillRect(-8, -4, 16, 16);
  // Helmet
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(-7, -15, 14, 11);
  // Visor slit
  ctx.fillStyle = hasTag(entity, 'HOSTILE') ? '#ef4444' : '#0f172a';
  ctx.fillRect(-3, -11, 9, 3);
  // Plume
  ctx.fillStyle = hasTag(entity, 'HOSTILE') ? '#ef4444' : '#eab308';
  ctx.fillRect(-2, -19, 5, 4);

  // Shield
  ctx.fillStyle = '#475569';
  ctx.fillRect(-13, -3, 6, 12);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(-11, 0, 2, 6);

  // Spear
  ctx.fillStyle = '#78350f';
  ctx.fillRect(9, -16, 3, 28);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(8, -21, 5, 6);

  ctx.restore();
}

function drawCatSprite(
  ctx: CanvasRenderingContext2D,
  entity: EntityState,
  time: number,
): void {
  const tailWag = Math.sin(time * 4) * 3;
  ctx.save();
  ctx.translate(Math.round(entity.x), Math.round(entity.y - entity.z));
  const scale = getEntityScale(entity);
  ctx.scale(entity.facing * scale, scale);
  if (hasTag(entity, 'SHADOW')) ctx.globalAlpha = 0.45;

  // Curled/alert body
  ctx.fillStyle = '#d97706';
  ctx.fillRect(-8, -2, 16, 10);
  // Stripes
  ctx.fillStyle = '#92400e';
  ctx.fillRect(-4, -2, 3, 5);
  ctx.fillRect(2, -2, 3, 5);
  // Head
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(3, -10, 10, 9);
  // Ears
  ctx.fillRect(3, -13, 3, 3);
  ctx.fillRect(10, -13, 3, 3);
  // Eyes
  ctx.fillStyle = hasTag(entity, 'SLEEPING') ? '#78350f' : '#fef08a';
  ctx.fillRect(6, -7, 2, hasTag(entity, 'SLEEPING') ? 1 : 2);
  ctx.fillRect(10, -7, 2, hasTag(entity, 'SLEEPING') ? 1 : 2);
  // Tail
  ctx.fillStyle = '#d97706';
  ctx.fillRect(-13, -4 + Math.round(tailWag * 0.4), 6, 3);

  ctx.restore();
}

function drawMouseSprite(
  ctx: CanvasRenderingContext2D,
  entity: EntityState,
  time: number,
): void {
  const twitch = Math.sin(time * 10) * 1;
  ctx.save();
  ctx.translate(Math.round(entity.x), Math.round(entity.y - entity.z));
  const scale = getEntityScale(entity);
  ctx.scale(entity.facing * scale, scale);

  // Body
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(-7, -3, 13, 8);
  // Ears
  ctx.fillStyle = '#f472b6';
  ctx.fillRect(1, -7, 4, 4);
  // Eye & Nose
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(4, -1, 2, 2);
  ctx.fillStyle = '#f472b6';
  ctx.fillRect(6, 1, 2, 2);
  // Tail
  ctx.fillStyle = '#f472b6';
  ctx.fillRect(-13, 1 + Math.round(twitch), 6, 2);

  ctx.restore();
}

function drawGateSprite(
  ctx: CanvasRenderingContext2D,
  entity: EntityState,
  time: number,
): void {
  const isOpen = hasTag(entity, 'OPEN') || hasTag(entity, 'GIANT');
  ctx.save();
  ctx.translate(Math.round(entity.x), Math.round(entity.y));

  // Stone archway
  ctx.fillStyle = '#475569';
  ctx.fillRect(-19, -28, 38, 56);
  ctx.fillStyle = '#334155';
  ctx.fillRect(-15, -24, 30, 48);

  if (isOpen) {
    // Swirling golden/arcane portal
    const pulse = Math.sin(time * 6) * 3;
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(-13, -22, 26, 46);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(
      -8 + Math.round(pulse * 0.4),
      -16,
      16 - Math.round(Math.abs(pulse) * 0.5),
      34,
    );
  } else {
    // Dark void + iron bars
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-13, -22, 26, 46);
    ctx.fillStyle = '#94a3b8';
    for (let bx = -9; bx <= 9; bx += 6) {
      ctx.fillRect(bx, -22, 2, 46);
    }
    ctx.fillRect(-13, -6, 26, 3);
  }

  ctx.restore();
}

function drawCrackedWallSprite(
  ctx: CanvasRenderingContext2D,
  entity: EntityState,
): void {
  const { width, height } = getScaledSize(entity);
  const left = Math.round(entity.x - width / 2);
  const top = Math.round(entity.y - height / 2);

  ctx.save();
  if (hasTag(entity, 'SHADOW')) ctx.globalAlpha = 0.45;

  ctx.fillStyle = '#57534e';
  ctx.fillRect(left, top, Math.round(width), Math.round(height));

  // Brick joints
  ctx.fillStyle = '#44403c';
  for (let y = top; y < top + height; y += 28) {
    ctx.fillRect(left, y, Math.round(width), 3);
  }

  // Jagged cracks
  ctx.strokeStyle = '#1c1917';
  ctx.lineWidth = 3;
  for (let y = top + 20; y < top + height - 20; y += 64) {
    ctx.beginPath();
    ctx.moveTo(left + 6, y);
    ctx.lineTo(left + width * 0.45, y + 14);
    ctx.lineTo(left + width * 0.3, y + 28);
    ctx.lineTo(left + width - 6, y + 40);
    ctx.stroke();
  }
  ctx.restore();
}

function drawMushroomSprite(
  ctx: CanvasRenderingContext2D,
  entity: EntityState,
  time: number,
): void {
  const pulse = hasTag(entity, 'BOUNCY') ? Math.sin(time * 5) * 0.08 : 0;
  ctx.save();
  ctx.translate(Math.round(entity.x), Math.round(entity.y));
  const scale = getEntityScale(entity);
  ctx.scale(scale * (1 + pulse), scale * (1 - pulse));

  // Stem
  ctx.fillStyle = '#fef3c7';
  ctx.fillRect(-5, 0, 10, 12);
  // Cap
  ctx.fillStyle = hasTag(entity, 'BOUNCY') ? '#84cc16' : '#ef4444';
  ctx.fillRect(-14, -12, 28, 13);
  ctx.fillRect(-10, -16, 20, 5);
  // Spots
  ctx.fillStyle = '#fef9c3';
  ctx.fillRect(-9, -10, 5, 5);
  ctx.fillRect(4, -11, 5, 5);
  ctx.fillRect(-2, -6, 4, 4);

  ctx.restore();
}

function drawBossSprite(
  ctx: CanvasRenderingContext2D,
  entity: EntityState,
  time: number,
): void {
  const hover = Math.sin(time * 3.5) * 4;
  ctx.save();
  ctx.translate(Math.round(entity.x), Math.round(entity.y - entity.z + hover));
  const scale = getEntityScale(entity);
  ctx.scale(scale * entity.squashX, scale * entity.squashY);
  if (hasTag(entity, 'SHADOW')) ctx.globalAlpha = 0.45;

  // Writhe tentacles
  ctx.fillStyle = '#312e81';
  for (let i = -2; i <= 2; i++) {
    const sway = Math.sin(time * 6 + i) * 4;
    ctx.fillRect(i * 8 - 3, 12, 6, 12 + Math.round(sway));
  }

  // Ink-Eater body
  ctx.fillStyle = '#1e1b4b';
  ctx.fillRect(-18, -18, 36, 32);
  ctx.fillStyle = '#4c1d95';
  ctx.fillRect(-14, -22, 28, 8);

  // Glowing eyes & maw
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(-10, -8, 6, 6);
  ctx.fillRect(4, -8, 6, 6);
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(-8, -6, 2, 2);
  ctx.fillRect(6, -6, 2, 2);

  ctx.fillStyle = '#090610';
  ctx.fillRect(-9, 3, 18, 7);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(-6, 3, 3, 3);
  ctx.fillRect(3, 3, 3, 3);

  ctx.restore();
}

function drawGenericEntitySprite(
  ctx: CanvasRenderingContext2D,
  entity: EntityState,
  time: number,
): void {
  const { width, height } = getScaledSize(entity);
  const left = Math.round(entity.x - width / 2);
  const top = Math.round(entity.y - height / 2);

  ctx.save();
  if (hasTag(entity, 'SHADOW')) ctx.globalAlpha = 0.45;

  switch (entity.type) {
    case 'PIT': {
      const frozen = hasTag(entity, 'ICE');
      ctx.fillStyle = frozen ? '#0891b2' : '#9a3412';
      ctx.fillRect(left, top, Math.round(width), Math.round(height));
      ctx.fillStyle = frozen ? '#22d3ee' : '#f97316';
      ctx.fillRect(left + 4, top + 4, Math.round(width) - 8, Math.round(height) - 8);
      if (frozen) {
        ctx.strokeStyle = '#cffafe';
        ctx.lineWidth = 2;
        ctx.strokeRect(left + 6, top + 6, Math.round(width) - 12, Math.round(height) - 12);
      } else {
        // Bubbling lava dots
        ctx.fillStyle = '#fde047';
        for (let i = 0; i < 6; i++) {
          const bx = left + 16 + ((i * 37) % Math.max(20, Math.round(width) - 32));
          const by =
            top +
            24 +
            ((i * 73 + Math.floor(time * 20)) % Math.max(20, Math.round(height) - 48));
          ctx.fillRect(bx, by, 6, 6);
        }
      }
      break;
    }
    case 'STATUE': {
      ctx.fillStyle = hasTag(entity, 'ICE') ? '#22d3ee' : '#64748b';
      ctx.fillRect(Math.round(entity.x - 12), Math.round(entity.y - 16), 24, 32);
      ctx.fillStyle = hasTag(entity, 'ICE') ? '#cffafe' : '#94a3b8';
      ctx.fillRect(Math.round(entity.x - 8), Math.round(entity.y - 14), 16, 12);
      break;
    }
    case 'LANTERN': {
      ctx.fillStyle = '#334155';
      ctx.fillRect(Math.round(entity.x - 8), Math.round(entity.y - 12), 16, 24);
      ctx.fillStyle = hasTag(entity, 'SHADOW') ? '#6366f1' : '#fbbf24';
      ctx.fillRect(Math.round(entity.x - 5), Math.round(entity.y - 7), 10, 14);
      break;
    }
    case 'TRAP': {
      ctx.fillStyle = '#475569';
      ctx.fillRect(Math.round(entity.x - 12), Math.round(entity.y - 12), 24, 24);
      ctx.fillStyle = hasTag(entity, 'FIRE') ? '#f59e0b' : '#94a3b8';
      ctx.fillRect(Math.round(entity.x - 7), Math.round(entity.y - 7), 14, 14);
      break;
    }
    case 'BOULDER': {
      const s = getEntityScale(entity);
      const r = Math.round(16 * s);
      ctx.fillStyle = '#57534e';
      ctx.fillRect(Math.round(entity.x - r), Math.round(entity.y - r), r * 2, r * 2);
      ctx.fillStyle = '#78716c';
      ctx.fillRect(Math.round(entity.x - r + 4), Math.round(entity.y - r + 4), r, r);
      break;
    }
    case 'NARROW_GRATE': {
      ctx.fillStyle = '#64748b';
      for (let y = top; y < top + height; y += 18) {
        ctx.fillRect(left, y, Math.round(width), 6);
      }
      break;
    }
    default: {
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(left, top, Math.round(width), Math.round(height));
    }
  }

  ctx.restore();
}

function drawStatusBadges(
  ctx: CanvasRenderingContext2D,
  entity: EntityState,
): void {
  const activeTags = entity.tags.filter((t): t is WordTag => t !== 'NORMAL');
  if (activeTags.length === 0) return;

  const { height } = getScaledSize(entity);
  const badgeY = Math.round(entity.y - entity.z - height / 2 - 12);
  const totalWidth = activeTags.length * 16;
  let startX = Math.round(entity.x - totalWidth / 2 + 8);

  for (const tag of activeTags) {
    const rule = TAG_RULES[tag];
    ctx.save();
    ctx.fillStyle = '#0e0b16';
    ctx.fillRect(startX - 7, badgeY - 7, 14, 14);
    ctx.strokeStyle = rule.color;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(startX - 7, badgeY - 7, 14, 14);
    ctx.fillStyle = rule.color;
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(rule.badge_icon, startX, badgeY);
    ctx.restore();
    startX += 16;
  }
}

function drawSteamClouds(
  ctx: CanvasRenderingContext2D,
  clouds: SteamCloud[],
  time: number,
): void {
  for (const cloud of clouds) {
    const fade = Math.min(1, cloud.remainingSeconds / 1.5);
    ctx.save();
    ctx.globalAlpha = 0.42 * fade;
    ctx.fillStyle = '#e2e8f0';
    for (let i = 0; i < 5; i++) {
      const angle = (Math.PI * 2 * i) / 5 + time * 0.7;
      const px = cloud.x + Math.cos(angle) * (cloud.radius * 0.32);
      const py = cloud.y + Math.sin(angle) * (cloud.radius * 0.25);
      ctx.beginPath();
      ctx.arc(px, py, cloud.radius * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawDynamicLighting(
  ctx: CanvasRenderingContext2D,
  world: PhysicsWorldState,
): void {
  const lightSources: Array<{ x: number; y: number; color: string; radius: number }> = [];
  const allActors: EntityState[] = [
    world.hero,
    ...world.entities.filter((e) => !e.destroyed),
  ];

  for (const e of allActors) {
    if (hasTag(e, 'FIRE') || hasTag(e, 'LAVA')) {
      lightSources.push({ x: e.x, y: e.y, color: 'rgba(249, 115, 22, 0.24)', radius: 110 });
    } else if (hasTag(e, 'ICE')) {
      lightSources.push({ x: e.x, y: e.y, color: 'rgba(6, 182, 212, 0.20)', radius: 95 });
    } else if (e.type === 'GATE' && (hasTag(e, 'OPEN') || hasTag(e, 'GIANT'))) {
      lightSources.push({ x: e.x, y: e.y, color: 'rgba(234, 179, 8, 0.26)', radius: 120 });
    } else if (e.type === 'LANTERN') {
      lightSources.push({ x: e.x, y: e.y, color: 'rgba(245, 158, 11, 0.22)', radius: 100 });
    }
  }

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const light of lightSources) {
    const grad = ctx.createRadialGradient(light.x, light.y, 4, light.x, light.y, light.radius);
    grad.addColorStop(0, light.color);
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(light.x, light.y, light.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Subtle radial vignette
  const vignette = ctx.createRadialGradient(
    ARENA_WIDTH / 2,
    ARENA_HEIGHT / 2,
    ARENA_HEIGHT * 0.42,
    ARENA_WIDTH / 2,
    ARENA_HEIGHT / 2,
    ARENA_WIDTH * 0.65,
  );
  vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vignette.addColorStop(1, 'rgba(10, 7, 18, 0.42)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
}

function getDebugBoxColor(entity: EntityState): string {
  if (hasTag(entity, 'SHADOW')) return '#a855f7'; // purple = phased
  if (
    hasTag(entity, 'HOSTILE') ||
    hasTag(entity, 'LAVA') ||
    hasTag(entity, 'FIRE') ||
    entity.type === 'PIT' ||
    entity.type === 'TRAP'
  ) {
    return '#ef4444'; // red = hazard
  }
  if (entity.type === 'GATE' || hasTag(entity, 'BOUNCY') || hasTag(entity, 'ICE')) {
    return '#06b6d4'; // cyan = trigger
  }
  return '#22c55e'; // green = walkable / safe
}

export function renderPhysicsDebugOverlay(
  ctx: CanvasRenderingContext2D,
  world: PhysicsWorldState,
  stats: DebugRenderStats,
): void {
  const actors: EntityState[] = [
    world.hero,
    ...world.entities.filter((e) => !e.destroyed),
  ];

  ctx.save();

  for (const actor of actors) {
    const { width, height } = getScaledSize(actor);
    const left = actor.x - width / 2;
    const top = actor.y - height / 2;

    // AABB hitbox
    ctx.strokeStyle = getDebugBoxColor(actor);
    ctx.lineWidth = 1.5;
    ctx.strokeRect(left, top, width, height);

    // 95px elemental proximity ring
    if (hasTag(actor, 'FIRE') || hasTag(actor, 'LAVA') || hasTag(actor, 'ICE')) {
      ctx.save();
      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = hasTag(actor, 'ICE') ? '#06b6d4' : '#f97316';
      ctx.beginPath();
      ctx.arc(actor.x, actor.y, ELEMENTAL_PROXIMITY_RADIUS, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Live velocity vector (yellow arrow)
    const speed = Math.hypot(actor.vx, actor.vy);
    if (speed > 4) {
      const endX = actor.x + actor.vx * 0.25;
      const endY = actor.y + actor.vy * 0.25;
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(actor.x, actor.y);
      ctx.lineTo(endX, endY);
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.fillRect(endX - 2, endY - 2, 4, 4);
    }

    // Entity tag state label
    ctx.fillStyle = '#f8fafc';
    ctx.font = '10px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(
      `${actor.id}[${actor.tags.join(',')}]`,
      actor.x,
      top + height + 11,
    );
  }

  // Telemetry box
  ctx.fillStyle = 'rgba(14, 11, 22, 0.84)';
  ctx.fillRect(WALL_THICKNESS + 6, WALL_THICKNESS + 6, 235, 58);
  ctx.strokeStyle = '#22c55e';
  ctx.lineWidth = 1;
  ctx.strokeRect(WALL_THICKNESS + 6, WALL_THICKNESS + 6, 235, 58);

  ctx.fillStyle = '#22c55e';
  ctx.font = 'bold 11px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(
    `PHYSICS DEBUG (P) | FPS: ${Math.round(stats.fps)}`,
    WALL_THICKNESS + 14,
    WALL_THICKNESS + 22,
  );
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '10px monospace';
  ctx.fillText(
    `dt_acc: ${(stats.accumulator * 1000).toFixed(2)}ms | particles: ${stats.particleCount}`,
    WALL_THICKNESS + 14,
    WALL_THICKNESS + 38,
  );
  ctx.fillText(
    `hero z: ${world.hero.z.toFixed(1)} vz: ${world.hero.vz.toFixed(0)}`,
    WALL_THICKNESS + 14,
    WALL_THICKNESS + 53,
  );

  ctx.restore();
}

export function renderWorld(
  ctx: CanvasRenderingContext2D,
  world: PhysicsWorldState,
  time: number,
): void {
  drawDungeonBackground(ctx);

  // Draw ground-level entities (PIT, TRAP, NARROW_GRATE) first
  for (const entity of world.entities) {
    if (entity.destroyed) continue;
    if (entity.type === 'PIT' || entity.type === 'TRAP' || entity.type === 'NARROW_GRATE') {
      drawGenericEntitySprite(ctx, entity, time);
    }
  }

  // Draw standing entities + Hero
  const actors: EntityState[] = [
    ...world.entities.filter(
      (e) => !e.destroyed && e.type !== 'PIT' && e.type !== 'TRAP' && e.type !== 'NARROW_GRATE',
    ),
    world.hero,
  ].sort((a, b) => a.y - b.y);

  for (const actor of actors) {
    if (actor.type !== 'CRACKED_WALL' && actor.type !== 'GATE') {
      drawGroundShadow(ctx, actor.x, actor.y, getScaledSize(actor).width, actor.z);
    }

    switch (actor.type) {
      case 'HERO':
        drawHeroSprite(ctx, actor as HeroState, time);
        break;
      case 'DRAGON':
        drawDragonSprite(ctx, actor, time);
        break;
      case 'GUARD':
        drawGuardSprite(ctx, actor, time);
        break;
      case 'CAT':
        drawCatSprite(ctx, actor, time);
        break;
      case 'MOUSE':
        drawMouseSprite(ctx, actor, time);
        break;
      case 'GATE':
        drawGateSprite(ctx, actor, time);
        break;
      case 'CRACKED_WALL':
        drawCrackedWallSprite(ctx, actor);
        break;
      case 'MUSHROOM':
        drawMushroomSprite(ctx, actor, time);
        break;
      case 'BOSS':
        drawBossSprite(ctx, actor, time);
        break;
      default:
        drawGenericEntitySprite(ctx, actor, time);
        break;
    }

    drawStatusBadges(ctx, actor);
  }

  drawSteamClouds(ctx, world.steamClouds, time);
  drawDynamicLighting(ctx, world);
}
