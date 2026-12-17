import type {
  ChainReactionEvent,
  EntityState,
  EntityType,
  HeroState,
  InputState,
  LevelConfig,
  SteamCloud,
} from '../types/game';
import {
  evaluateChainReactions,
  handleGiantStompTiny,
  hasTag,
  isPinballEntity,
} from './chainReactions';

export const FIXED_DT = 1 / 60;
export const MAX_FRAME_DT = 0.05;

export const ARENA_WIDTH = 800;
export const ARENA_HEIGHT = 480;
export const WALL_THICKNESS = 24;

export const KINEMATICS = {
  hero_acceleration: 1450,
  hero_max_speed: 225,
  tiny_speed_multiplier: 1.35,
  giant_speed_multiplier: 0.72,
  ground_friction: 0.82,
  ice_friction: 0.97,
  air_drag: 0.985,
  knockback_impulse: 460,
  bounce_impulse_xy: 420,
  bounce_impulse_z: 360,
  gravity_z: 1150,
  pinball_restitution: 0.92,
  corner_nudge_px: 6,
  z_clearance_threshold: 14,
} as const;

export interface PhysicsWorldState {
  levelId: number;
  hero: HeroState;
  entities: EntityState[];
  steamClouds: SteamCloud[];
  elapsedSeconds: number;
  levelCleared: boolean;
  gameOver: boolean;
}

export interface PhysicsStepResult {
  events: ChainReactionEvent[];
  heroDamaged: boolean;
  wallSmashed: boolean;
  bounced: boolean;
  levelCleared: boolean;
  gameOver: boolean;
}

interface AABB {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

function getDefaultDimensions(type: EntityType): { width: number; height: number } {
  switch (type) {
    case 'HERO':
      return { width: 28, height: 28 };
    case 'CAT':
    case 'MOUSE':
      return { width: 24, height: 24 };
    case 'GATE':
      return { width: 38, height: 56 };
    case 'DRAGON':
    case 'BOSS':
      return { width: 48, height: 48 };
    case 'BOULDER':
      return { width: 34, height: 34 };
    case 'CRACKED_WALL':
      return { width: 52, height: 420 };
    case 'NARROW_GRATE':
      return { width: 24, height: 420 };
    case 'PIT':
      return { width: 140, height: 360 };
    default:
      return { width: 32, height: 32 };
  }
}

export function getEntityScale(entity: Pick<EntityState, 'type' | 'tags'>): number {
  const isHero = entity.type === 'HERO';
  if (hasTag(entity, 'GIANT')) {
    return isHero ? 1.65 : 1.75;
  }
  if (hasTag(entity, 'TINY')) {
    return isHero ? 0.55 : 0.5;
  }
  return 1;
}

export function getScaledSize(entity: Pick<EntityState, 'type' | 'tags' | 'width' | 'height'>): {
  width: number;
  height: number;
} {
  const scale = getEntityScale(entity);
  return {
    width: entity.width * scale,
    height: entity.height * scale,
  };
}

function getEntityAABB(entity: EntityState): AABB {
  const { width, height } = getScaledSize(entity);
  const halfW = width / 2;
  const halfH = height / 2;
  return {
    left: entity.x - halfW,
    right: entity.x + halfW,
    top: entity.y - halfH,
    bottom: entity.y + halfH,
  };
}

function aabbOverlaps(a: AABB, b: AABB): boolean {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

export function createPhysicsWorld(level: LevelConfig): PhysicsWorldState {
  const heroSlot = level.hero_slot;
  const heroInitialTag = level.hero_initial_tag ?? 'NORMAL';
  const heroSize = getDefaultDimensions('HERO');

  const hero: HeroState = {
    id: 'hero',
    type: 'HERO',
    x: level.hero_start.x,
    y: level.hero_start.y,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    width: heroSize.width,
    height: heroSize.height,
    slots: heroSlot ? { [heroSlot]: heroInitialTag } : {},
    tags: heroSlot ? [heroInitialTag] : ['NORMAL'],
    facing: 1,
    hp: 3,
    hearts: 3,
    maxHearts: 3,
    invulnTimer: 0,
    startledTimer: 0,
    confusedTimer: 0,
    squashX: 1,
    squashY: 1,
    heroSlot,
  };

  const entities: EntityState[] = level.entities.map((cfg) => {
    const defaults = getDefaultDimensions(cfg.type);
    const tags = Object.values(cfg.slots);
    return {
      id: cfg.id,
      type: cfg.type,
      x: cfg.x,
      y: cfg.y,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      width: cfg.width ?? defaults.width,
      height: cfg.height ?? defaults.height,
      slots: { ...cfg.slots },
      tags: tags.length > 0 ? tags : ['NORMAL'],
      facing: -1,
      hp: 3,
      invulnTimer: 0,
      startledTimer: 0,
      confusedTimer: 0,
      squashX: 1,
      squashY: 1,
      destroyed: false,
    };
  });

  return {
    levelId: level.id,
    hero,
    entities,
    steamClouds: [],
    elapsedSeconds: 0,
    levelCleared: false,
    gameOver: false,
  };
}

export function syncEntityTags(world: PhysicsWorldState): void {
  const heroTags = Object.values(world.hero.slots);
  world.hero.tags = heroTags.length > 0 ? heroTags : ['NORMAL'];
  for (const entity of world.entities) {
    const tags = Object.values(entity.slots);
    entity.tags = tags.length > 0 ? tags : ['NORMAL'];
  }
}

function isSolidObstacle(actor: EntityState, obstacle: EntityState): boolean {
  if (obstacle.destroyed || actor.id === obstacle.id) return false;

  // SHADOW tag disables solid collision for both actor and obstacle
  if (hasTag(actor, 'SHADOW') || hasTag(obstacle, 'SHADOW')) {
    return false;
  }

  switch (obstacle.type) {
    case 'CRACKED_WALL':
      return true;
    case 'NARROW_GRATE':
      return !hasTag(actor, 'TINY');
    case 'BOULDER':
      return true;
    case 'STATUE':
      return true;
    case 'GATE':
      // LOCKED gate is solid unless GIANT forces it open; OPEN gate is passable
      if (hasTag(obstacle, 'OPEN') || hasTag(obstacle, 'GIANT')) {
        return false;
      }
      return hasTag(obstacle, 'LOCKED');
    default:
      return false;
  }
}

function clampToArena(entity: EntityState, bounceOnWall: boolean, restitution: number): boolean {
  const { width, height } = getScaledSize(entity);
  const minX = WALL_THICKNESS + width / 2;
  const maxX = ARENA_WIDTH - WALL_THICKNESS - width / 2;
  const minY = WALL_THICKNESS + height / 2;
  const maxY = ARENA_HEIGHT - WALL_THICKNESS - height / 2;

  let hitWall = false;

  if (entity.x < minX) {
    entity.x = minX;
    entity.vx = bounceOnWall ? Math.abs(entity.vx) * restitution : 0;
    hitWall = true;
  } else if (entity.x > maxX) {
    entity.x = maxX;
    entity.vx = bounceOnWall ? -Math.abs(entity.vx) * restitution : 0;
    hitWall = true;
  }

  if (entity.y < minY) {
    entity.y = minY;
    entity.vy = bounceOnWall ? Math.abs(entity.vy) * restitution : 0;
    hitWall = true;
  } else if (entity.y > maxY) {
    entity.y = maxY;
    entity.vy = bounceOnWall ? -Math.abs(entity.vy) * restitution : 0;
    hitWall = true;
  }

  return hitWall;
}

function moveWithAxisSeparatedCollisions(
  actor: EntityState,
  obstacles: EntityState[],
  dt: number,
  options: {
    bounceOnImpact: boolean;
    restitution: number;
    onObstacleHit?: (obstacle: EntityState) => boolean; // return true if obstacle was destroyed/pushed
  },
): { hitWall: boolean; hitObstacle: boolean } {
  let hitObstacle = false;
  const nudge = KINEMATICS.corner_nudge_px;

  // --- X AXIS ---
  actor.x += actor.vx * dt;
  for (const obs of obstacles) {
    if (!isSolidObstacle(actor, obs)) continue;
    const aBox = getEntityAABB(actor);
    const oBox = getEntityAABB(obs);
    if (!aabbOverlaps(aBox, oBox)) continue;

    if (options.onObstacleHit?.(obs)) {
      continue;
    }

    // 6px corner-sliding nudge along Y
    const overlapTop = aBox.bottom - oBox.top;
    const overlapBottom = oBox.bottom - aBox.top;
    if (overlapTop > 0 && overlapTop <= nudge) {
      actor.y -= overlapTop + 0.5;
      continue;
    }
    if (overlapBottom > 0 && overlapBottom <= nudge) {
      actor.y += overlapBottom + 0.5;
      continue;
    }

    hitObstacle = true;
    const { width } = getScaledSize(actor);
    if (actor.vx > 0) {
      actor.x = oBox.left - width / 2;
    } else if (actor.vx < 0) {
      actor.x = oBox.right + width / 2;
    }
    actor.vx = options.bounceOnImpact ? -actor.vx * options.restitution : 0;
  }

  // --- Y AXIS ---
  actor.y += actor.vy * dt;
  for (const obs of obstacles) {
    if (!isSolidObstacle(actor, obs)) continue;
    const aBox = getEntityAABB(actor);
    const oBox = getEntityAABB(obs);
    if (!aabbOverlaps(aBox, oBox)) continue;

    if (options.onObstacleHit?.(obs)) {
      continue;
    }

    // 6px corner-sliding nudge along X
    const overlapLeft = aBox.right - oBox.left;
    const overlapRight = oBox.right - aBox.left;
    if (overlapLeft > 0 && overlapLeft <= nudge) {
      actor.x -= overlapLeft + 0.5;
      continue;
    }
    if (overlapRight > 0 && overlapRight <= nudge) {
      actor.x += overlapRight + 0.5;
      continue;
    }

    hitObstacle = true;
    const { height } = getScaledSize(actor);
    if (actor.vy > 0) {
      actor.y = oBox.top - height / 2;
    } else if (actor.vy < 0) {
      actor.y = oBox.bottom + height / 2;
    }
    actor.vy = options.bounceOnImpact ? -actor.vy * options.restitution : 0;
  }

  const hitWall = clampToArena(actor, options.bounceOnImpact, options.restitution);
  return { hitWall, hitObstacle };
}

function integrateZAxis(entity: EntityState, dt: number): void {
  if (entity.z > 0 || entity.vz !== 0) {
    entity.z += entity.vz * dt;
    entity.vz -= KINEMATICS.gravity_z * dt;
    if (entity.z <= 0) {
      entity.z = 0;
      entity.vz = 0;
      entity.squashX = 1.2;
      entity.squashY = 0.8;
    }
  }
  // Relax squash-and-stretch back to 1
  entity.squashX += (1 - entity.squashX) * Math.min(1, dt * 12);
  entity.squashY += (1 - entity.squashY) * Math.min(1, dt * 12);
}

function isHeroOnIceSurface(hero: HeroState, entities: EntityState[]): boolean {
  if (hasTag(hero, 'LAVA')) return false;
  if (hasTag(hero, 'ICE')) return true;
  if (hero.z > KINEMATICS.z_clearance_threshold) return false;

  const hBox = getEntityAABB(hero);
  return entities.some(
    (e) =>
      !e.destroyed &&
      e.type === 'PIT' &&
      hasTag(e, 'ICE') &&
      aabbOverlaps(hBox, getEntityAABB(e)),
  );
}

function updateHero(
  world: PhysicsWorldState,
  input: InputState,
  dt: number,
): { wallSmashed: boolean; bounced: boolean } {
  const { hero, entities } = world;
  let wallSmashed = false;
  let bounced = false;

  if (hero.invulnTimer > 0) {
    hero.invulnTimer = Math.max(0, hero.invulnTimer - dt);
  }

  // LOCKED hero is rooted in place
  const isLocked = hasTag(hero, 'LOCKED');

  let ix = 0;
  let iy = 0;
  if (!isLocked) {
    if (input.left) ix -= 1;
    if (input.right) ix += 1;
    if (input.up) iy -= 1;
    if (input.down) iy += 1;
  }

  if (ix !== 0 && iy !== 0) {
    const inv = 1 / Math.SQRT2;
    ix *= inv;
    iy *= inv;
  }

  if (ix !== 0) {
    hero.facing = ix > 0 ? 1 : -1;
  }

  // Speed multipliers from tags
  let speedMult = 1;
  if (hasTag(hero, 'TINY')) speedMult *= KINEMATICS.tiny_speed_multiplier;
  if (hasTag(hero, 'GIANT')) speedMult *= KINEMATICS.giant_speed_multiplier;
  if (hasTag(hero, 'SLEEPING')) speedMult *= 0.35;
  if (hasTag(hero, 'OPEN')) speedMult *= 1.15;

  const accel = KINEMATICS.hero_acceleration * speedMult;
  hero.vx += ix * accel * dt;
  hero.vy += iy * accel * dt;

  // BOUNCY Hero Spacebar jump
  if (!isLocked && hasTag(hero, 'BOUNCY') && input.jump && hero.z <= 0.5) {
    hero.vz = KINEMATICS.bounce_impulse_z;
    hero.squashX = 0.8;
    hero.squashY = 1.25;
    bounced = true;
  }

  // Friction / Air drag
  const onIce = isHeroOnIceSurface(hero, entities);
  const baseDrag =
    hero.z > 0
      ? KINEMATICS.air_drag
      : onIce
        ? KINEMATICS.ice_friction
        : KINEMATICS.ground_friction;
  const dragFactor = Math.pow(baseDrag, dt * 60);

  if (ix === 0 || onIce || hero.z > 0) {
    hero.vx *= dragFactor;
  } else {
    hero.vx *= Math.pow(0.9, dt * 60);
  }
  if (iy === 0 || onIce || hero.z > 0) {
    hero.vy *= dragFactor;
  } else {
    hero.vy *= Math.pow(0.9, dt * 60);
  }

  // Clamp max speed unless launched/sliding fast
  const maxSpeed = KINEMATICS.hero_max_speed * speedMult;
  const currentSpeed = Math.hypot(hero.vx, hero.vy);
  if (!onIce && hero.z <= 0 && currentSpeed > maxSpeed) {
    const scale = maxSpeed / currentSpeed;
    hero.vx *= scale;
    hero.vy *= scale;
  }

  const isBouncyHero = hasTag(hero, 'BOUNCY');
  const { hitWall, hitObstacle } = moveWithAxisSeparatedCollisions(hero, entities, dt, {
    bounceOnImpact: isBouncyHero,
    restitution: isBouncyHero ? 0.85 : 0,
    onObstacleHit: (obs) => {
      if (hasTag(hero, 'GIANT') && !hasTag(hero, 'SHADOW')) {
        if (obs.type === 'CRACKED_WALL') {
          obs.destroyed = true;
          wallSmashed = true;
          return true;
        }
        if (obs.type === 'BOULDER') {
          obs.vx = hero.vx * 0.9;
          obs.vy = hero.vy * 0.9;
          return false;
        }
      }
      return false;
    },
  });

  if (isBouncyHero && (hitWall || hitObstacle) && hero.z <= 0.5) {
    hero.vz = KINEMATICS.bounce_impulse_z * 0.75;
    bounced = true;
  }

  integrateZAxis(hero, dt);
  return { wallSmashed, bounced };
}

function updateEntities(
  world: PhysicsWorldState,
  dt: number,
  events: ChainReactionEvent[],
): void {
  const { hero, entities } = world;
  const heroHasFriendly = hasTag(hero, 'FRIENDLY');
  const heroHasHostile = hasTag(hero, 'HOSTILE');

  for (const entity of entities) {
    if (entity.destroyed) continue;

    if (entity.invulnTimer > 0) entity.invulnTimer = Math.max(0, entity.invulnTimer - dt);
    if (entity.startledTimer > 0) entity.startledTimer = Math.max(0, entity.startledTimer - dt);
    if (entity.confusedTimer > 0) entity.confusedTimer = Math.max(0, entity.confusedTimer - dt);

    const isImmobile =
      hasTag(entity, 'LOCKED') ||
      hasTag(entity, 'ICE') ||
      (hasTag(entity, 'SLEEPING') && entity.startledTimer <= 0);

    const isMovingActor =
      entity.type === 'GUARD' ||
      entity.type === 'DRAGON' ||
      entity.type === 'BOSS' ||
      entity.type === 'CAT' ||
      entity.type === 'MOUSE' ||
      entity.type === 'BOULDER';

    if (isMovingActor && !isImmobile) {
      const pinball = isPinballEntity(entity);

      if (pinball) {
        // High-speed pinball ricochet
        const speed = Math.hypot(entity.vx, entity.vy);
        if (speed < 240) {
          const dx = hero.x - entity.x || 1;
          const dy = hero.y - entity.y || 0.5;
          const norm = Math.hypot(dx, dy) || 1;
          entity.vx = (dx / norm) * KINEMATICS.bounce_impulse_xy;
          entity.vy = (dy / norm) * KINEMATICS.bounce_impulse_xy;
        }
      } else if (hasTag(entity, 'HOSTILE') && entity.type !== 'BOULDER') {
        if (entity.confusedTimer > 0) {
          // Wander aimlessly inside STEAM
          const angle = Math.sin(world.elapsedSeconds * 3.7 + entity.x * 0.05) * Math.PI;
          entity.vx += Math.cos(angle) * 260 * dt;
          entity.vy += Math.sin(angle) * 260 * dt;
        } else {
          // Pursue hero with 105px/s steering (30% slower if hero is FRIENDLY, 0.65x if GIANT)
          const dx = hero.x - entity.x;
          const dy = hero.y - entity.y;
          const dist = Math.hypot(dx, dy) || 1;
          let pursueSpeed = 105;
          if (heroHasFriendly) pursueSpeed *= 0.7;
          if (hasTag(entity, 'GIANT')) pursueSpeed *= 0.65;

          // HOSTILE Hero pushes TINY foes away
          if (heroHasHostile && hasTag(entity, 'TINY') && dist < 130) {
            entity.vx = -(dx / dist) * pursueSpeed * 1.4;
            entity.vy = -(dy / dist) * pursueSpeed * 1.4;
          } else {
            entity.vx = (dx / dist) * pursueSpeed;
            entity.vy = (dy / dist) * pursueSpeed;
          }
        }
      } else if (hasTag(entity, 'FRIENDLY') && entity.type !== 'BOULDER') {
        const dx = hero.x - entity.x;
        const dy = hero.y - entity.y;
        const dist = Math.hypot(dx, dy) || 1;
        if (dist > 64) {
          entity.vx = (dx / dist) * 72;
          entity.vy = (dy / dist) * 72;
        } else {
          entity.vx *= 0.85;
          entity.vy *= 0.85;
        }
      } else {
        entity.vx *= Math.pow(KINEMATICS.ground_friction, dt * 60);
        entity.vy *= Math.pow(KINEMATICS.ground_friction, dt * 60);
      }

      if (Math.abs(entity.vx) > 5) {
        entity.facing = entity.vx > 0 ? 1 : -1;
      }

      const { hitWall, hitObstacle } = moveWithAxisSeparatedCollisions(entity, entities, dt, {
        bounceOnImpact: pinball,
        restitution: pinball ? KINEMATICS.pinball_restitution : 0,
      });

      if (pinball && (hitWall || hitObstacle)) {
        events.push({
          type: 'PINBALL_RICOCHET',
          sourceId: entity.id,
          x: entity.x,
          y: entity.y,
          label: 'PINBALL RICOCHET!',
        });
      }
    } else if (isImmobile) {
      entity.vx = 0;
      entity.vy = 0;
    }

    integrateZAxis(entity, dt);
  }
}

function resolveHeroInteractions(
  world: PhysicsWorldState,
  events: ChainReactionEvent[],
): { heroDamaged: boolean; bounced: boolean } {
  const { hero, entities } = world;
  let heroDamaged = false;
  let bounced = false;
  const hBox = getEntityAABB(hero);
  const heroAirborneClear = hero.z > KINEMATICS.z_clearance_threshold;

  for (const entity of entities) {
    if (entity.destroyed) continue;
    if (!aabbOverlaps(hBox, getEntityAABB(entity))) continue;

    // Gate completion check
    if (entity.type === 'GATE') {
      if (hasTag(entity, 'OPEN') || hasTag(entity, 'GIANT')) {
        world.levelCleared = true;
        return { heroDamaged, bounced };
      }
      continue;
    }

    // BOUNCY world entity launches Hero along z-axis & forward velocity across hazards
    if (hasTag(entity, 'BOUNCY') && !heroAirborneClear) {
      hero.vz = KINEMATICS.bounce_impulse_z;
      const dx = hero.x - entity.x;
      const dy = hero.y - entity.y;
      const norm = Math.hypot(dx, dy) || 1;
      hero.vx = (Math.abs(hero.vx) > 20 ? Math.sign(hero.vx) : dx / norm) * KINEMATICS.bounce_impulse_xy;
      hero.vy += (dy / norm) * 140;
      hero.squashX = 0.78;
      hero.squashY = 1.28;
      bounced = true;
      continue;
    }

    // GIANT Hero stomps TINY enemy harmlessly
    if (hasTag(hero, 'GIANT') && hasTag(entity, 'TINY') && entity.type !== 'BOULDER') {
      if (entity.startledTimer <= 0) {
        events.push(handleGiantStompTiny(hero, entity));
      }
      continue;
    }

    // Pinball entity knocks back Hero
    if (isPinballEntity(entity) && hero.invulnTimer <= 0) {
      const dx = hero.x - entity.x;
      const dy = hero.y - entity.y;
      const norm = Math.hypot(dx, dy) || 1;
      hero.vx = (dx / norm) * KINEMATICS.knockback_impulse;
      hero.vy = (dy / norm) * KINEMATICS.knockback_impulse;
      hero.hearts = Math.max(0, hero.hearts - 1);
      hero.invulnTimer = 1.0;
      heroDamaged = true;
      if (hero.hearts <= 0) world.gameOver = true;
      continue;
    }

    // Ground hazards (cleared when hero.z > 14)
    const isGroundHazard =
      entity.type === 'PIT' || entity.type === 'TRAP' || hasTag(entity, 'LAVA');
    const pitFrozenSafe = entity.type === 'PIT' && hasTag(entity, 'ICE');

    if (isGroundHazard && !pitFrozenSafe && !heroAirborneClear) {
      if (hasTag(entity, 'LAVA') || hasTag(entity, 'FIRE') || entity.type === 'PIT') {
        if (hero.invulnTimer <= 0) {
          const dx = hero.x - entity.x;
          const dy = hero.y - entity.y;
          const norm = Math.hypot(dx, dy) || 1;
          hero.vx = (dx / norm) * KINEMATICS.knockback_impulse;
          hero.vy = (dy / norm) * KINEMATICS.knockback_impulse;
          hero.hearts = Math.max(0, hero.hearts - 1);
          hero.invulnTimer = 1.0;
          heroDamaged = true;
          if (hero.hearts <= 0) world.gameOver = true;
        }
        continue;
      }
    }

    // Hostile / Fire entity contact damage
    const isPassiveOrDisabled =
      hasTag(entity, 'LOCKED') ||
      hasTag(entity, 'SLEEPING') ||
      hasTag(entity, 'ICE') ||
      hasTag(entity, 'OPEN') ||
      hasTag(entity, 'FRIENDLY') ||
      hasTag(entity, 'TINY');

    const dealsContactDamage =
      (hasTag(entity, 'HOSTILE') && !isPassiveOrDisabled) ||
      (hasTag(entity, 'FIRE') && !heroAirborneClear);

    if (dealsContactDamage && hero.invulnTimer <= 0) {
      const dx = hero.x - entity.x;
      const dy = hero.y - entity.y;
      const norm = Math.hypot(dx, dy) || 1;
      hero.vx = (dx / norm) * KINEMATICS.knockback_impulse;
      hero.vy = (dy / norm) * KINEMATICS.knockback_impulse;
      hero.hearts = Math.max(0, hero.hearts - 1);
      hero.invulnTimer = 1.0;
      heroDamaged = true;
      if (hero.hearts <= 0) world.gameOver = true;
    }
  }

  return { heroDamaged, bounced };
}

export function stepPhysics(
  world: PhysicsWorldState,
  input: InputState,
  dt: number = FIXED_DT,
): PhysicsStepResult {
  if (world.levelCleared || world.gameOver) {
    return {
      events: [],
      heroDamaged: false,
      wallSmashed: false,
      bounced: false,
      levelCleared: world.levelCleared,
      gameOver: world.gameOver,
    };
  }

  world.elapsedSeconds += dt;
  syncEntityTags(world);

  const chainResult = evaluateChainReactions(
    world.hero,
    world.entities,
    world.steamClouds,
    dt,
  );
  world.steamClouds = chainResult.steamClouds;
  const events: ChainReactionEvent[] = [...chainResult.events];

  const heroMove = updateHero(world, input, dt);
  updateEntities(world, dt, events);
  const interaction = resolveHeroInteractions(world, events);

  return {
    events,
    heroDamaged: interaction.heroDamaged,
    wallSmashed: heroMove.wallSmashed,
    bounced: heroMove.bounced || interaction.bounced,
    levelCleared: world.levelCleared,
    gameOver: world.gameOver,
  };
}

export function runFixedTimestep(
  accumulator: number,
  frameDtSeconds: number,
  onStep: (fixedDt: number) => void,
): { accumulator: number; alpha: number; steps: number } {
  const clampedDt = Math.min(Math.max(0, frameDtSeconds), MAX_FRAME_DT);
  let nextAccumulator = accumulator + clampedDt;
  let steps = 0;

  while (nextAccumulator >= FIXED_DT) {
    onStep(FIXED_DT);
    nextAccumulator -= FIXED_DT;
    steps += 1;
  }

  return {
    accumulator: nextAccumulator,
    alpha: nextAccumulator / FIXED_DT,
    steps,
  };
}
