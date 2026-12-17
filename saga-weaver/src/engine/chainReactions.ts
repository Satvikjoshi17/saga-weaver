import type {
  ChainReactionEvent,
  EntityState,
  HeroState,
  SteamCloud,
  WordTag,
} from '../types/game';

export const ELEMENTAL_PROXIMITY_RADIUS = 95;
export const FIRE_WAKE_RADIUS = 75;
export const STEAM_CLOUD_RADIUS = 85;
export const STEAM_CLOUD_DURATION = 6;

export function hasTag(entity: Pick<EntityState, 'tags'>, tag: WordTag): boolean {
  return entity.tags.includes(tag);
}

export function isPinballEntity(entity: Pick<EntityState, 'tags'>): boolean {
  return hasTag(entity, 'BOUNCY') && hasTag(entity, 'HOSTILE');
}

export function distanceBetween(
  a: { x: number; y: number },
  b: { x: number; y: number },
): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export function spawnSteamCloud(
  x: number,
  y: number,
  sourceId: string,
  targetId?: string,
): { cloud: SteamCloud; event: ChainReactionEvent } {
  const cloud: SteamCloud = {
    id: `steam_${Math.round(x)}_${Math.round(y)}_${Date.now()}`,
    x,
    y,
    radius: STEAM_CLOUD_RADIUS,
    remainingSeconds: STEAM_CLOUD_DURATION,
  };
  const event: ChainReactionEvent = {
    type: 'STEAM_CLOUD',
    sourceId,
    targetId,
    x,
    y,
    label: 'STEAM REACTION!',
  };
  return { cloud, event };
}

export function handleGiantStompTiny(
  hero: HeroState,
  target: EntityState,
  launchSpeed = 460,
): ChainReactionEvent {
  const dx = target.x - hero.x;
  const dy = target.y - hero.y;
  const dist = Math.hypot(dx, dy) || 1;
  target.vx = (dx / dist) * launchSpeed;
  target.vy = (dy / dist) * launchSpeed;
  target.vz = 260;
  target.startledTimer = Math.max(target.startledTimer, 0.8);

  return {
    type: 'GIANT_STOMP_TINY',
    sourceId: hero.id,
    targetId: target.id,
    x: target.x,
    y: target.y,
    label: 'TINY LAUNCH!',
  };
}

export function evaluateChainReactions(
  hero: HeroState,
  entities: EntityState[],
  existingSteamClouds: SteamCloud[],
  dt: number,
): { events: ChainReactionEvent[]; steamClouds: SteamCloud[] } {
  const events: ChainReactionEvent[] = [];

  // Tick down active steam clouds and prune expired ones
  const steamClouds: SteamCloud[] = [];
  for (const cloud of existingSteamClouds) {
    const remaining = cloud.remainingSeconds - dt;
    if (remaining > 0) {
      steamClouds.push({ ...cloud, remainingSeconds: remaining });
    }
  }

  const activeActors: EntityState[] = [
    hero,
    ...entities.filter((e) => !e.destroyed),
  ];

  // 1. FIRE or LAVA within 95px of ICE -> persistent STEAM cloud (radius 85px, 6s duration)
  for (let i = 0; i < activeActors.length; i++) {
    const a = activeActors[i];
    const aIsHeat = hasTag(a, 'FIRE') || hasTag(a, 'LAVA');
    const aIsIce = hasTag(a, 'ICE');
    if (!aIsHeat && !aIsIce) continue;

    for (let j = i + 1; j < activeActors.length; j++) {
      const b = activeActors[j];
      const bIsHeat = hasTag(b, 'FIRE') || hasTag(b, 'LAVA');
      const bIsIce = hasTag(b, 'ICE');

      const isHeatIcePair = (aIsHeat && bIsIce) || (aIsIce && bIsHeat);
      if (!isHeatIcePair) continue;

      if (distanceBetween(a, b) <= ELEMENTAL_PROXIMITY_RADIUS) {
        const midX = (a.x + b.x) / 2;
        const midY = (a.y + b.y) / 2;
        const alreadyCovered = steamClouds.some(
          (c) => Math.hypot(c.x - midX, c.y - midY) < 48,
        );
        if (!alreadyCovered) {
          const { cloud, event } = spawnSteamCloud(midX, midY, a.id, b.id);
          steamClouds.push(cloud);
          events.push(event);
        }
      }
    }
  }

  // HOSTILE enemies inside STEAM lose line-of-sight and wander aimlessly
  for (const entity of entities) {
    if (entity.destroyed || !hasTag(entity, 'HOSTILE')) continue;
    const insideSteam = steamClouds.some(
      (cloud) => distanceBetween(entity, cloud) <= cloud.radius,
    );
    if (insideSteam) {
      entity.confusedTimer = Math.max(entity.confusedTimer, 0.25);
    }
  }

  // 2. FIRE near SLEEPING entity (within 75px) -> wakes briefly & pushes away from heat
  for (const heatSource of activeActors) {
    if (!hasTag(heatSource, 'FIRE')) continue;
    for (const sleeper of entities) {
      if (sleeper.destroyed || sleeper.id === heatSource.id) continue;
      if (!hasTag(sleeper, 'SLEEPING')) continue;

      const dist = distanceBetween(heatSource, sleeper);
      if (dist <= FIRE_WAKE_RADIUS && sleeper.startledTimer <= 0) {
        const dx = sleeper.x - heatSource.x;
        const dy = sleeper.y - heatSource.y;
        const norm = Math.hypot(dx, dy) || 1;
        sleeper.vx += (dx / norm) * 220;
        sleeper.vy += (dy / norm) * 220;
        sleeper.startledTimer = 1.5;
        events.push({
          type: 'FIRE_WAKES_SLEEPING',
          sourceId: heatSource.id,
          targetId: sleeper.id,
          x: sleeper.x,
          y: sleeper.y,
          label: 'STARTLED!',
        });
      }
    }
  }

  return { events, steamClouds };
}
