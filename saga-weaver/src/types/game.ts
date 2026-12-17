export type WordTag =
  | 'NORMAL'
  | 'HOSTILE'
  | 'FRIENDLY'
  | 'SLEEPING'
  | 'LOCKED'
  | 'OPEN'
  | 'LAVA'
  | 'ICE'
  | 'FIRE'
  | 'GIANT'
  | 'TINY'
  | 'BOUNCY'
  | 'SHADOW';

export type EntityType =
  | 'HERO'
  | 'CAT'
  | 'GUARD'
  | 'GATE'
  | 'PIT'
  | 'STATUE'
  | 'CRACKED_WALL'
  | 'MOUSE'
  | 'LANTERN'
  | 'MUSHROOM'
  | 'DRAGON'
  | 'TRAP'
  | 'BOSS'
  | 'BOULDER'
  | 'NARROW_GRATE'
  | 'STEAM';

export interface Vec2 {
  x: number;
  y: number;
}

export type EntitySlots = Record<string, WordTag>;

export interface LevelEntityConfig {
  id: string;
  type: EntityType;
  x: number;
  y: number;
  width?: number;
  height?: number;
  slots: EntitySlots;
}

export interface LevelConfig {
  id: number;
  name: string;
  par_swaps: number;
  hint: string;
  sentence_template: string;
  margin_words: WordTag[];
  hero_start: Vec2;
  hero_slot?: string;
  hero_initial_tag?: WordTag;
  boss_scramble_interval_seconds?: number;
  is_sandbox?: boolean;
  entities: LevelEntityConfig[];
}

export interface JudgeSandboxConfig {
  enabled: boolean;
  entry_point: string;
  features: string[];
  infinite_ink: boolean;
  available_tags: WordTag[];
  level: LevelConfig;
}

export interface TagRule {
  tag: WordTag;
  label: string;
  color: string;
  badge_icon: string;
  hero_effect: string;
  world_effect: string;
  is_active_tag: boolean;
}

export interface EntityState {
  id: string;
  type: EntityType;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  width: number;
  height: number;
  slots: EntitySlots;
  tags: WordTag[];
  facing: 1 | -1;
  hp: number;
  invulnTimer: number;
  startledTimer: number;
  confusedTimer: number;
  squashX: number;
  squashY: number;
  destroyed?: boolean;
}

export interface HeroState extends EntityState {
  type: 'HERO';
  hearts: number;
  maxHearts: number;
  heroSlot?: string;
}

export interface SteamCloud {
  id: string;
  x: number;
  y: number;
  radius: number;
  remainingSeconds: number;
}

export type ChainReactionType =
  | 'STEAM_CLOUD'
  | 'PINBALL_RICOCHET'
  | 'GIANT_STOMP_TINY'
  | 'FIRE_WAKES_SLEEPING';

export interface ChainReactionEvent {
  type: ChainReactionType;
  sourceId: string;
  targetId?: string;
  x: number;
  y: number;
  label: string;
}

export interface SwapLogEntry {
  levelId: number;
  timestampMs: number;
  fromWord: WordTag;
  fromEntity: string;
  toWord: WordTag;
  toEntity: string;
  triggeredChainReaction: boolean;
}

export interface InkState {
  current: number;
  max: number;
  regenSeconds: number;
  regenProgress: number;
  infinite: boolean;
}

export type ScoreRank = 'S' | 'A' | 'B' | 'C';

export interface ScoreBreakdown {
  baseLevelClear: number;
  minimalSwapsBonus: number;
  chainReactionBonus: number;
  speedBonus: number;
  totalScore: number;
  rank: ScoreRank;
  rankTitle: string;
}

export type GameScreen =
  | 'TITLE'
  | 'PLAYING'
  | 'PAUSED'
  | 'LEVEL_CLEAR'
  | 'VICTORY';

export interface InputState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  jump: boolean;
}
