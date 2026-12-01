// config.js — World constants for EMBERFALL (Last Light of the Hollow).
// One place for every number the sim, renderer and HUD share, so a balance
// change is one edit, never a hunt through three files.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const WORLD_W = 2400;
export const WORLD_H = 1440;

// A full day is 90 s of daylight, dusk 10 s, night 45 s, dawn 10 s (60 Hz).
export const DAY_TICKS = 90 * 60;
export const DUSK_TICKS = 10 * 60;
export const NIGHT_TICKS = 45 * 60;
export const DAWN_TICKS = 10 * 60;
export const DAYS_TO_WIN = 3; // survive 3 nights; dawn of Day 4 is the win.

export const PLAYER_SPEED = 175; // px per second
export const PLAYER_RADIUS = 16;
export const GATHER_RANGE = 150; // px from Mara to a resource she can work
export const CLICK_RANGE = 170; // px from a click to its target
export const AXE_RANGE = 85; // px from Mara to a wolf she can hit
export const AXE_DAMAGE = 34; // 3 hits kill a wolf (100 hp)
export const WOLF_HP = 100;
export const WOLF_BITE = 12;
export const WOLF_BITE_COOLDOWN = 70; // ticks between bites

// Hunger: 100 points drain over ~200 s; a berry is +25, meat +20.
export const HUNGER_DRAIN_PER_TICK = 100 / (200 * 60);
export const STARVE_DAMAGE_PER_TICK = 2 / 60;
export const NIGHT_COLD_DAMAGE_PER_TICK = 0.5 / 60; // outside Ember's light
export const BERRY_FOOD = 25;
export const MEAT_FOOD = 20;

// Ember the fire spirit: fire 0–100. Day burns slow, night burns fast.
// Light radius = LIGHT_BASE + fire * LIGHT_PER_FIRE.
export const FIRE_MAX = 100;
export const FIRE_DRAIN_DAY = 100 / (150 * 60);
export const FIRE_DRAIN_NIGHT = 100 / (75 * 60);
export const FIRE_PER_WOOD = 25; // feeding one wood
export const LIGHT_BASE = 100;
export const LIGHT_PER_FIRE = 1.5;

// Build costs. The campfire births Ember; the shelter lets Mara sleep the
// night away; spikes hold wolves at the light's edge.
export const COSTS = {
  fire: { wood: 5, stone: 3 },
  shelter: { wood: 8, fiber: 4 },
  spikes: { wood: 4, stone: 2 },
};
export const MAX_SPIKES = 6;
export const SLEEP_HEAL = 30;
export const SLEEP_HUNGER_COST = 15;
export const SLEEP_FIRE_COST = 20;

// Resource yields: one item per hit, hp hits to deplete.
export const RESOURCE_DEFS = {
  tree: { hp: 3, yield: 'wood', label: 'Pine' },
  stone: { hp: 2, yield: 'stone', label: 'Stone' },
  bush: { hp: 3, yield: 'berry', label: 'Berry bush' },
  grass: { hp: 2, yield: 'fiber', label: 'Dry grass' },
};

export const ITEM_LABELS = {
  wood: 'Wood', stone: 'Stone', berry: 'Berries', fiber: 'Fiber', meat: 'Meat',
};
