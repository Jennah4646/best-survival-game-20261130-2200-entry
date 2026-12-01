// sim.js — The pure deterministic simulation of EMBERFALL.
// No DOM, no canvas, no Date, no Math.random: the same seed and the same
// inputs always produce the same state. Node can import this file directly,
// which is how the headless tests prove the game (see work/test-sim.mjs).
//
// The loop: gather wood, stone, berries and fiber by day -> build a campfire
// (Ember the fire spirit is born) -> build a shelter and spike fences ->
// at night wolves circle Ember's ring of light. Feed Ember wood to grow the
// ring; fight wolves that slip through with the axe. Eat to keep hunger up.
// Survive 3 nights: dawn of Day 4 wins. Health or hunger at zero loses,
// and if Ember's fire dies at night, the dark takes Mara too.
import {
  WORLD_W, WORLD_H, DAY_TICKS, DUSK_TICKS, NIGHT_TICKS, DAWN_TICKS,
  DAYS_TO_WIN, PLAYER_SPEED, PLAYER_RADIUS, GATHER_RANGE, CLICK_RANGE,
  AXE_RANGE, AXE_DAMAGE, WOLF_HP, WOLF_BITE, WOLF_BITE_COOLDOWN,
  HUNGER_DRAIN_PER_TICK, STARVE_DAMAGE_PER_TICK, NIGHT_COLD_DAMAGE_PER_TICK,
  BERRY_FOOD, MEAT_FOOD, FIRE_MAX, FIRE_DRAIN_DAY, FIRE_DRAIN_NIGHT,
  FIRE_PER_WOOD, LIGHT_BASE, LIGHT_PER_FIRE, COSTS, MAX_SPIKES,
  SLEEP_HEAL, SLEEP_HUNGER_COST, SLEEP_FIRE_COST, RESOURCE_DEFS,
} from './config.js';
import { mulberry32, randInt } from './rng.js';

export function lightRadius(sim) {
  if (!sim.camp.fireBuilt || sim.camp.fire <= 0) return 0;
  return LIGHT_BASE + sim.camp.fire * LIGHT_PER_FIRE;
}

export function isNight(sim) {
  return sim.phase === 'night' || sim.phase === 'dusk';
}

export function canAfford(sim, kind) {
  const cost = COSTS[kind];
  for (const [item, n] of Object.entries(cost)) {
    if ((sim.player.inv[item] || 0) < n) return false;
  }
  return true;
}

function pay(sim, kind) {
  const cost = COSTS[kind];
  for (const [item, n] of Object.entries(cost)) sim.player.inv[item] -= n;
}

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

// --- World generation: one seeded deal of the Hollow -----------------------
// The camp clearing sits at the world centre; the pond in the north-west;
// resources scattered everywhere except the clearing and the pond.
export function createSim(seed = 7) {
  const rng = mulberry32(seed);
  const sim = {
    seed,
    rng,
    tick: 0,
    state: 'title', // title | playing | won | lost
    day: 1,
    phase: 'day', // day | dusk | night | dawn
    phaseTick: 0,
    player: {
      x: WORLD_W / 2 - 120, y: WORLD_H / 2 + 60,
      hp: 100, hunger: 100, face: 1, walkPhase: 0, swing: 0, moving: false,
      inv: { wood: 0, stone: 0, berry: 0, fiber: 0, meat: 0 },
    },
    camp: { x: WORLD_W / 2, y: WORLD_H / 2, fireBuilt: false, fire: 0, shelterBuilt: false, spikes: [] },
    pond: { x: WORLD_W * 0.22, y: WORLD_H * 0.26, rx: 190, ry: 110 },
    resources: [],
    wolves: [],
    buildSel: 'fire',
    hint: '',
    hintTick: 0,
    stats: { gathered: 0, built: 0, wolvesDown: 0, fed: 0, eaten: 0 },
    lostReason: '',
    floaters: [], // {x, y, text, tick} — pickup feedback, render reads these
  };
  // Deterministic scatter: rejection-sample away from camp and pond.
  const kinds = [
    ['tree', 26], ['stone', 10], ['bush', 12], ['grass', 14],
  ];
  let id = 0;
  for (const [kind, count] of kinds) {
    for (let i = 0; i < count; i++) {
      let x = 0; let y = 0; let ok = false;
      for (let tries = 0; tries < 40 && !ok; tries++) {
        x = 80 + rng() * (WORLD_W - 160);
        y = 80 + rng() * (WORLD_H - 160);
        const dc = dist(x, y, sim.camp.x, sim.camp.y);
        const dp = dist(x, y, sim.pond.x, sim.pond.y) / 1.4;
        ok = dc > 190 && dp > 210;
      }
      const def = RESOURCE_DEFS[kind];
      sim.resources.push({ id: id++, kind, x, y, hp: def.hp, maxHp: def.hp, shake: 0 });
    }
  }
  // Grass tufts and flowers are pure decoration: fixed at generation so the
  // renderer never rolls dice.
  sim.decor = [];
  for (let i = 0; i < 220; i++) {
    sim.decor.push({
      x: rng() * WORLD_W, y: rng() * WORLD_H,
      kind: rng() < 0.72 ? 'tuft' : 'flower',
      hue: randInt(rng, 0, 3), phase: rng() * Math.PI * 2,
    });
  }
  return sim;
}

export function startRun(sim) {
  sim.state = 'playing';
  sim.day = 1;
  sim.phase = 'day';
  sim.phaseTick = 0;
  sim.tick = 0;
}

// --- Phases ----------------------------------------------------------------
function phaseLength(sim) {
  return sim.phase === 'day' ? DAY_TICKS
    : sim.phase === 'dusk' ? DUSK_TICKS
    : sim.phase === 'night' ? NIGHT_TICKS : DAWN_TICKS;
}

function advancePhase(sim) {
  if (sim.phase === 'day') { sim.phase = 'dusk'; }
  else if (sim.phase === 'dusk') { sim.phase = 'night'; spawnWolves(sim); }
  else if (sim.phase === 'night') { sim.phase = 'dawn'; }
  else {
    // dawn -> next day. Dawn of Day 4 is the win.
    sim.day += 1;
    if (sim.day > DAYS_TO_WIN) { sim.state = 'won'; return; }
    sim.phase = 'day';
  }
  sim.phaseTick = 0;
}

function spawnWolves(sim) {
  const count = 2 + sim.day; // night 1: 3 wolves, night 2: 4, night 3: 5
  for (let i = 0; i < count; i++) {
    const edge = Math.floor(sim.rng() * 4);
    let x = 0; let y = 0;
    if (edge === 0) { x = sim.rng() * WORLD_W; y = 60; }
    else if (edge === 1) { x = sim.rng() * WORLD_W; y = WORLD_H - 60; }
    else if (edge === 2) { x = 60; y = sim.rng() * WORLD_H; }
    else { x = WORLD_W - 60; y = sim.rng() * WORLD_H; }
    sim.wolves.push({
      x, y, hp: WOLF_HP, state: 'approach', cool: 0,
      circleDir: sim.rng() < 0.5 ? 1 : -1, circleAngle: sim.rng() * Math.PI * 2,
    });
  }
}

// --- Actions ---------------------------------------------------------------
function nearestResource(sim, x, y, maxD) {
  let best = null; let bestD = maxD;
  for (const r of sim.resources) {
    const d = dist(x, y, r.x, r.y);
    if (d < bestD) { best = r; bestD = d; }
  }
  return best;
}

function nearestWolf(sim, x, y, maxD) {
  let best = null; let bestD = maxD;
  for (const w of sim.wolves) {
    const d = dist(x, y, w.x, w.y);
    if (d < bestD) { best = w; bestD = d; }
  }
  return best;
}

function gatherAt(sim, x, y) {
  const p = sim.player;
  const r = nearestResource(sim, x, y, CLICK_RANGE);
  if (!r) return;
  if (dist(p.x, p.y, r.x, r.y) > GATHER_RANGE + 40) {
    setHint(sim, 'Too far — walk closer, then click.');
    return;
  }
  r.hp -= 1;
  r.shake = 8;
  p.swing = 10;
  const def = RESOURCE_DEFS[r.kind];
  p.inv[def.yield] += 1;
  sim.stats.gathered += 1;
  sim.floaters.push({ x: r.x, y: r.y - 30, text: `+1 ${def.yield}`, tick: sim.tick });
  if (r.hp <= 0) {
    sim.resources = sim.resources.filter((o) => o !== r);
    setHint(sim, `${def.label} cleared — ${def.yield} gathered.`);
  }
}

function axeAt(sim, x, y) {
  const p = sim.player;
  const w = nearestWolf(sim, x, y, CLICK_RANGE);
  if (!w) return false;
  if (dist(p.x, p.y, w.x, w.y) > AXE_RANGE + 60) return false;
  w.hp -= AXE_DAMAGE;
  p.swing = 10;
  // Knockback away from Mara.
  const dx = w.x - p.x; const dy = w.y - p.y;
  const d = Math.hypot(dx, dy) || 1;
  w.x += (dx / d) * 26; w.y += (dy / d) * 26;
  sim.floaters.push({ x: w.x, y: w.y - 24, text: `-${AXE_DAMAGE}`, tick: sim.tick });
  if (w.hp <= 0) {
    sim.wolves = sim.wolves.filter((o) => o !== w);
    p.inv.meat += 1;
    sim.stats.wolvesDown += 1;
    setHint(sim, 'Wolf driven off — +1 meat.');
  }
  return true;
}

function tryBuild(sim) {
  const p = sim.player;
  const sel = sim.buildSel;
  const dCamp = dist(p.x, p.y, sim.camp.x, sim.camp.y);
  if (dCamp > 230) { setHint(sim, 'Build at the camp clearing — walk to the stones.'); return; }
  if (sel === 'fire' && sim.camp.fireBuilt) { setHint(sim, 'The campfire already burns.'); return; }
  if (sel === 'shelter' && sim.camp.shelterBuilt) { setHint(sim, 'The shelter already stands.'); return; }
  if (sel === 'spikes' && sim.camp.spikes.length >= MAX_SPIKES) { setHint(sim, 'The fence is complete — 6 spikes.'); return; }
  if (!canAfford(sim, sel)) {
    const c = COSTS[sel];
    setHint(sim, `Need ${Object.entries(c).map(([k, n]) => `${n} ${k}`).join(' + ')}.`);
    return;
  }
  pay(sim, sel);
  sim.stats.built += 1;
  if (sel === 'fire') {
    sim.camp.fireBuilt = true;
    sim.camp.fire = 60;
    setHint(sim, 'The campfire catches — EMBER is born! Feed it wood (F).');
  } else if (sel === 'shelter') {
    sim.camp.shelterBuilt = true;
    setHint(sim, 'Shelter raised — sleep here at night (E) to heal.');
  } else {
    const ang = Math.atan2(p.y - sim.camp.y, p.x - sim.camp.x);
    sim.camp.spikes.push({
      angle: ang, x: sim.camp.x + Math.cos(ang) * 150, y: sim.camp.y + Math.sin(ang) * 150, hp: 3,
    });
    setHint(sim, 'Spike fence set — wolves think twice.');
  }
}

function tryFeed(sim) {
  const p = sim.player;
  if (!sim.camp.fireBuilt) { setHint(sim, 'No campfire yet — build one first (E).'); return; }
  if (dist(p.x, p.y, sim.camp.x, sim.camp.y) > 170) { setHint(sim, 'Stand by the fire to feed Ember.'); return; }
  if (p.inv.wood < 1) { setHint(sim, 'No wood — chop a pine first.'); return; }
  if (sim.camp.fire >= FIRE_MAX) { setHint(sim, 'Ember burns bright already.'); return; }
  p.inv.wood -= 1;
  sim.camp.fire = Math.min(FIRE_MAX, sim.camp.fire + FIRE_PER_WOOD);
  sim.stats.fed += 1;
  sim.floaters.push({ x: sim.camp.x, y: sim.camp.y - 46, text: 'Ember grows!', tick: sim.tick });
}

function tryEat(sim) {
  const p = sim.player;
  if (p.inv.berry > 0) {
    p.inv.berry -= 1; p.hunger = Math.min(100, p.hunger + BERRY_FOOD);
    sim.stats.eaten += 1;
    sim.floaters.push({ x: p.x, y: p.y - 34, text: `+${BERRY_FOOD} hunger`, tick: sim.tick });
  } else if (p.inv.meat > 0) {
    p.inv.meat -= 1; p.hunger = Math.min(100, p.hunger + MEAT_FOOD);
    sim.stats.eaten += 1;
    sim.floaters.push({ x: p.x, y: p.y - 34, text: `+${MEAT_FOOD} hunger`, tick: sim.tick });
  } else {
    setHint(sim, 'Nothing to eat — gather berries from the red bushes.');
  }
}

function trySleep(sim) {
  const p = sim.player;
  if (!sim.camp.shelterBuilt) return false;
  if (sim.phase !== 'night') { setHint(sim, 'Sleep is for the night.'); return false; }
  if (dist(p.x, p.y, sim.camp.x, sim.camp.y) > 170) { setHint(sim, 'Sleep at the shelter, by the camp.'); return false; }
  if (!sim.camp.fireBuilt || sim.camp.fire <= 0) { setHint(sim, 'No fire, no sleep — the night is too cold.'); return false; }
  if (sim.wolves.some((w) => dist(w.x, w.y, p.x, p.y) < 200)) {
    setHint(sim, 'Wolves too close to sleep!');
    return false;
  }
  // Skip to dawn: heal, pay hunger and fire, clear the wolves.
  sim.wolves = [];
  p.hp = Math.min(100, p.hp + SLEEP_HEAL);
  p.hunger = Math.max(0, p.hunger - SLEEP_HUNGER_COST);
  sim.camp.fire = Math.max(0, sim.camp.fire - SLEEP_FIRE_COST);
  sim.phase = 'dawn';
  sim.phaseTick = 0;
  setHint(sim, 'You sleep by the fire — dawn comes, and you are still here.');
  return true;
}

function setHint(sim, text) {
  sim.hint = text;
  sim.hintTick = sim.tick;
}

// --- Wolves ----------------------------------------------------------------
function stepWolves(sim) {
  const p = sim.player;
  const lr = lightRadius(sim);
  const night = sim.phase === 'night';
  for (const w of sim.wolves) {
    if (w.cool > 0) w.cool -= 1;
    const dPlayer = dist(w.x, w.y, p.x, p.y);
    const dCamp = dist(w.x, w.y, sim.camp.x, sim.camp.y);
    const playerLit = lr > 0 && dPlayer < lr && dist(p.x, p.y, sim.camp.x, sim.camp.y) < lr;
    const speed = (night ? 62 : 40) + sim.day * 4;
    let tx; let ty;
    if (!night) { tx = sim.camp.x; ty = sim.camp.y; }
    else if (lr > 0 && dCamp < lr - 12 && !playerLit) {
      // Inside the light: circle the ring, looking for a gap.
      w.state = 'circle';
      w.circleAngle += w.circleDir * 0.012;
      tx = sim.camp.x + Math.cos(w.circleAngle) * (lr + 18);
      ty = sim.camp.y + Math.sin(w.circleAngle) * (lr + 18);
    } else if (lr <= 0 || !playerLit) {
      // The dark is open, or Mara stepped out of the light: hunt her.
      w.state = 'attack';
      tx = p.x; ty = p.y;
    } else {
      w.state = 'approach';
      tx = sim.camp.x; ty = sim.camp.y;
    }
    // Spikes block wolves: a spike within 26 px stops the advance.
    let blocked = false;
    for (const s of sim.camp.spikes) {
      if (dist(w.x, w.y, s.x, s.y) < 30) { blocked = true; break; }
    }
    if (!blocked) {
      const dx = tx - w.x; const dy = ty - w.y;
      const d = Math.hypot(dx, dy) || 1;
      const step = Math.min(speed / 60, d);
      w.x += (dx / d) * step;
      w.y += (dy / d) * step;
    }
    if (dPlayer < 30 && w.cool <= 0) {
      p.hp -= WOLF_BITE;
      w.cool = WOLF_BITE_COOLDOWN;
      sim.floaters.push({ x: p.x, y: p.y - 34, text: `-${WOLF_BITE}`, tick: sim.tick });
    }
  }
}

// --- Main step ---------------------------------------------------------------
export function stepSim(sim, input = {}) {
  if (sim.state !== 'playing') return;
  sim.tick += 1;
  const p = sim.player;

  // Movement (WASD / arrows), clamped to the world.
  const mx = input.mx || 0; const my = input.my || 0;
  const len = Math.hypot(mx, my);
  if (len > 0) {
    const sp = (PLAYER_SPEED / 60);
    p.x = Math.max(PLAYER_RADIUS, Math.min(WORLD_W - PLAYER_RADIUS, p.x + (mx / len) * sp));
    p.y = Math.max(PLAYER_RADIUS, Math.min(WORLD_H - PLAYER_RADIUS, p.y + (my / len) * sp));
    p.face = mx !== 0 ? Math.sign(mx) : p.face;
    p.walkPhase += 0.22;
    p.moving = true;
  } else {
    p.moving = false;
  }
  if (p.swing > 0) p.swing -= 1;
  for (const r of sim.resources) if (r.shake > 0) r.shake -= 1;

  // Ember burns BEFORE actions: a fire built this tick starts at exactly 60
  // (tryBuild sets fire=60); draining first keeps the build-tick value exact
  // instead of 60 minus one tick of drain.
  if (sim.camp.fireBuilt && sim.camp.fire > 0) {
    const drain = sim.phase === 'night' || sim.phase === 'dusk' ? FIRE_DRAIN_NIGHT : FIRE_DRAIN_DAY;
    sim.camp.fire = Math.max(0, sim.camp.fire - drain);
  }

  // Selection applies BEFORE the build action, so pressing 2 then E in one
  // frame builds the shelter — not whatever was selected before. (Was: the
  // build ran first and used the stale selection; shelter builds failed.)
  if (input.buildSel) sim.buildSel = input.buildSel;

  // Click: axe first (wolves), then gather.
  if (input.click) {
    if (!axeAt(sim, input.click.x, input.click.y)) gatherAt(sim, input.click.x, input.click.y);
  }
  if (input.build) tryBuild(sim);
  if (input.feed) tryFeed(sim);
  if (input.eat) tryEat(sim);
  if (input.sleep) trySleep(sim);

  // Hunger always drains; starving hurts.
  p.hunger = Math.max(0, p.hunger - HUNGER_DRAIN_PER_TICK);
  if (p.hunger <= 0) p.hp -= STARVE_DAMAGE_PER_TICK;

  // The cold dark: at night, outside Ember's light, Mara freezes.
  if (sim.phase === 'night') {
    const lr = lightRadius(sim);
    const dCamp = dist(p.x, p.y, sim.camp.x, sim.camp.y);
    if (lr <= 0 || dCamp > lr) p.hp -= NIGHT_COLD_DAMAGE_PER_TICK;
  }

  stepWolves(sim);

  // Phase clock.
  sim.phaseTick += 1;
  if (sim.phaseTick >= phaseLength(sim)) advancePhase(sim);

  // Floaters fade after 50 ticks.
  sim.floaters = sim.floaters.filter((f) => sim.tick - f.tick < 50);

  // Deaths.
  if (p.hp <= 0) {
    p.hp = 0;
    sim.state = 'lost';
    if (p.hunger <= 0) sim.lostReason = 'Hunger took Mara on day ' + sim.day + '.';
    else if (sim.phase === 'night' && lightRadius(sim) <= 0) sim.lostReason = "Ember's fire died — and the night took Mara.";
    else sim.lostReason = 'The wolves of the Hollow took Mara on day ' + sim.day + '.';
  }
}

// A short hash of the gameplay state, for the determinism test: the same
// seed + the same scripted inputs must hash identically, every time.
export function stateHash(sim) {
  const p = sim.player;
  const s = [
    sim.tick, sim.day, sim.phase,
    Math.round(p.x), Math.round(p.y), Math.round(p.hp * 100), Math.round(p.hunger * 100),
    p.inv.wood, p.inv.stone, p.inv.berry, p.inv.fiber, p.inv.meat,
    sim.resources.length, sim.wolves.length, Math.round(sim.camp.fire),
    sim.stats.gathered, sim.stats.wolvesDown,
  ].join('|');
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(16);
}

// Score for the HUD and the end screens.
export function scoreOf(sim) {
  return sim.day * 1000 + sim.stats.gathered * 10 + sim.stats.built * 150
    + sim.stats.wolvesDown * 100 + sim.stats.fed * 20;
}
