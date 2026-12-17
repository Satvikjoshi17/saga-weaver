import type { JudgeSandboxConfig, LevelConfig } from '../types/game';
import { ACTIVE_WORD_TAGS } from './tagRules';

export const CAMPAIGN_LEVELS: LevelConfig[] = [
  {
    id: 1,
    name: 'Chapter I: The Watchman',
    par_swaps: 2,
    hint: 'Swap words in the scroll above (drag or click two tiles) to pacify the Guard and unlock the Gate.',
    sentence_template:
      'A {slot_cat} Cat naps while a {slot_guard} Guard blocks the {slot_gate} Gate.',
    margin_words: ['OPEN'],
    hero_start: { x: 85, y: 240 },
    entities: [
      { id: 'cat', type: 'CAT', x: 180, y: 115, slots: { slot_cat: 'SLEEPING' } },
      { id: 'guard', type: 'GUARD', x: 450, y: 240, slots: { slot_guard: 'HOSTILE' } },
      { id: 'gate', type: 'GATE', x: 725, y: 240, slots: { slot_gate: 'LOCKED' } },
    ],
  },
  {
    id: 2,
    name: 'Chapter II: Ice & Inertia',
    par_swaps: 1,
    hint: 'Freeze the boiling chasm—and watch your momentum on the slippery ice!',
    sentence_template:
      'A {slot_pit} Chasm boils before the {slot_gate} Gate while an {slot_statue} Statue glistens nearby.',
    margin_words: [],
    hero_start: { x: 85, y: 240 },
    entities: [
      {
        id: 'pit',
        type: 'PIT',
        x: 400,
        y: 240,
        width: 200,
        height: 420,
        slots: { slot_pit: 'LAVA' },
      },
      { id: 'statue', type: 'STATUE', x: 170, y: 110, slots: { slot_statue: 'ICE' } },
      { id: 'gate', type: 'GATE', x: 725, y: 240, slots: { slot_gate: 'OPEN' } },
    ],
  },
  {
    id: 3,
    name: 'Chapter III: Rewrite Yourself',
    par_swaps: 2,
    hint: 'You are part of the story too! Change your own Hero tag to smash walls, shrink through grates, or phase through stone.',
    sentence_template:
      'A {slot_hero} Hero faces a {slot_wall} Cracked-Wall and a {slot_gate} Gate beside a {slot_mouse} Mouse and {slot_lantern} Lantern.',
    margin_words: ['GIANT'],
    hero_start: { x: 85, y: 240 },
    hero_slot: 'slot_hero',
    hero_initial_tag: 'NORMAL',
    entities: [
      {
        id: 'wall',
        type: 'CRACKED_WALL',
        x: 360,
        y: 240,
        width: 52,
        height: 420,
        slots: { slot_wall: 'LOCKED' },
      },
      { id: 'mouse', type: 'MOUSE', x: 180, y: 365, slots: { slot_mouse: 'TINY' } },
      { id: 'lantern', type: 'LANTERN', x: 180, y: 110, slots: { slot_lantern: 'SHADOW' } },
      { id: 'gate', type: 'GATE', x: 725, y: 240, slots: { slot_gate: 'OPEN' } },
    ],
  },
  {
    id: 4,
    name: 'Chapter IV: Momentum & Paradox',
    par_swaps: 2,
    hint: 'Use BOUNCY physics to vault over the chasm—or turn the Dragon into a chaotic pinball!',
    sentence_template:
      'A {slot_d1} {slot_d2} Dragon patrols behind a {slot_chasm} Chasm near a {slot_shroom} Mushroom and {slot_gate} Gate.',
    margin_words: ['OPEN'],
    hero_start: { x: 75, y: 240 },
    entities: [
      {
        id: 'chasm',
        type: 'PIT',
        x: 290,
        y: 240,
        width: 130,
        height: 420,
        slots: { slot_chasm: 'LAVA' },
      },
      { id: 'shroom', type: 'MUSHROOM', x: 175, y: 240, slots: { slot_shroom: 'BOUNCY' } },
      {
        id: 'dragon',
        type: 'DRAGON',
        x: 540,
        y: 240,
        slots: { slot_d1: 'GIANT', slot_d2: 'HOSTILE' },
      },
      { id: 'gate', type: 'GATE', x: 725, y: 240, slots: { slot_gate: 'LOCKED' } },
    ],
  },
  {
    id: 5,
    name: 'Chapter V: Elemental Alchemy',
    par_swaps: 2,
    hint: 'Combine FIRE near ICE to trigger a blinding STEAM cloud that confuses the Sentinel!',
    sentence_template:
      'A {slot_hero} Hero sneaks past a {slot_sentinel} Sentinel near a {slot_brazier} Brazier, an {slot_crystal} Crystal, and a {slot_gate} Gate.',
    margin_words: ['OPEN'],
    hero_start: { x: 85, y: 240 },
    hero_slot: 'slot_hero',
    hero_initial_tag: 'NORMAL',
    entities: [
      { id: 'brazier', type: 'TRAP', x: 400, y: 195, slots: { slot_brazier: 'NORMAL' } },
      { id: 'crystal', type: 'STATUE', x: 400, y: 270, slots: { slot_crystal: 'ICE' } },
      { id: 'sentinel', type: 'GUARD', x: 470, y: 240, slots: { slot_sentinel: 'HOSTILE' } },
      { id: 'gate', type: 'GATE', x: 725, y: 240, slots: { slot_gate: 'FIRE' } },
    ],
  },
  {
    id: 6,
    name: 'Finale: The Ink-Eater',
    par_swaps: 3,
    hint: 'Every 8 seconds the Ink-Eater scrambles two words! Rewrite yourself or the Boss to reach the Portal.',
    boss_scramble_interval_seconds: 8,
    sentence_template:
      'A {slot_hero} Hero confronts the {slot_b1} {slot_b2} Ink-Eater guarding the {slot_portal} Portal beside an {slot_pillar} Pillar and {slot_trap} Trap.',
    margin_words: ['TINY', 'OPEN', 'SHADOW'],
    hero_start: { x: 80, y: 240 },
    hero_slot: 'slot_hero',
    hero_initial_tag: 'NORMAL',
    entities: [
      {
        id: 'boss',
        type: 'BOSS',
        x: 500,
        y: 240,
        slots: { slot_b1: 'GIANT', slot_b2: 'HOSTILE' },
      },
      { id: 'pillar', type: 'STATUE', x: 270, y: 115, slots: { slot_pillar: 'ICE' } },
      { id: 'trap', type: 'TRAP', x: 310, y: 360, slots: { slot_trap: 'FIRE' } },
      { id: 'portal', type: 'GATE', x: 725, y: 240, slots: { slot_portal: 'LOCKED' } },
    ],
  },
];

export const JUDGE_SANDBOX_CONFIG: JudgeSandboxConfig = {
  enabled: true,
  entry_point: "Dedicated 'Judge Sandbox' button on Title Screen",
  features: [
    'Infinite Ink (no cooldown)',
    'All 12 Word Tags available in an expandable Inkwell tray',
    'Sentence includes {slot_hero}, {slot_dragon}, {slot_pit}, {slot_boulder}, and {slot_gate}',
    "One-click 'Trigger Steam Reaction' and 'Toggle Physics Debug (P)' showcase buttons",
  ],
  infinite_ink: true,
  available_tags: ACTIVE_WORD_TAGS,
  level: {
    id: 0,
    name: 'Judge Sandbox: Systemic Playground',
    par_swaps: 99,
    hint: 'Infinite Ink! Drag any of the 12 Word Tags from the Inkwell onto the Hero, Dragon, Chasm, Boulder, or Gate.',
    sentence_template:
      'A {slot_hero} Hero experiments near a {slot_dragon} Dragon, a {slot_pit} Chasm, a {slot_boulder} Boulder, and the {slot_gate} Gate.',
    margin_words: ACTIVE_WORD_TAGS,
    hero_start: { x: 85, y: 240 },
    hero_slot: 'slot_hero',
    hero_initial_tag: 'NORMAL',
    is_sandbox: true,
    entities: [
      { id: 'dragon', type: 'DRAGON', x: 520, y: 150, slots: { slot_dragon: 'HOSTILE' } },
      {
        id: 'pit',
        type: 'PIT',
        x: 330,
        y: 240,
        width: 120,
        height: 280,
        slots: { slot_pit: 'LAVA' },
      },
      { id: 'boulder', type: 'BOULDER', x: 200, y: 340, slots: { slot_boulder: 'NORMAL' } },
      { id: 'gate', type: 'GATE', x: 725, y: 240, slots: { slot_gate: 'OPEN' } },
    ],
  },
};

export function getLevelById(id: number): LevelConfig | undefined {
  if (id === 0) {
    return JUDGE_SANDBOX_CONFIG.level;
  }
  return CAMPAIGN_LEVELS.find((level) => level.id === id);
}
