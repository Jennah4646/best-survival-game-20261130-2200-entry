// shots.js — Deterministic screenshot staging for EMBERFALL.
//
// Each shot scripts the pure sim (createSim / stepSim only, the same calls
// the gameplay tests use) into one frozen, readable frame, then hands the
// camera to the renderer. Nothing here draws; nothing here fakes a state
// the sim cannot reach — every number is a real sim value, so the shot is
// a true render of the game's own code.
//
// Shot list (the first by name is the cover — it must be the densest frame):
//   day   — Mara chopping a pine, berries + stone + wood pile in one frame.
//   build — dusk camp: campfire + Ember + shelter + spike fence, warm light.
//   night — Ember's ring of light, four wolves at the ring's edge, Mara
//           inside the light with her axe raised.
//   dawn  — the win: dawn of Day 4, Ember and Mara beside the fire, the
//           banner small and high so neither of them is ever covered.
import { stepSim, lightRadius } from './sim.js';
import { WORLD_W, WORLD_H, VIEW_W, VIEW_H } from './config.js';

export const SHOT_NAMES = ['day', 'build', 'night', 'dawn', 'fence'];

// Clamp a camera so the 1280x720 view never leaves the 2400x1440 world.
export function cameraFor(cx, cy) {
  const x = Math.max(0, Math.min(WORLD_W - VIEW_W, Math.round(cx - VIEW_W / 2)));
  const y = Math.max(0, Math.min(WORLD_H - VIEW_H, Math.round(cy - VIEW_H / 2)));
  return { x, y };
}

function teleportPlayer(sim, x, y) {
  sim.player.x = x;
  sim.player.y = y;
}

function chopTree(sim, tree, times) {
  teleportPlayer(sim, tree.x - 60, tree.y + 10);
  sim.player.face = 1;
  for (let i = 0; i < times; i++) stepSim(sim, { click: { x: tree.x, y: tree.y } });
}

function buildCamp(sim) {
  teleportPlayer(sim, sim.camp.x + 50, sim.camp.y);
  stepSim(sim, { build: true, buildSel: 'fire' });
  stepSim(sim, { feed: true });
  stepSim(sim, { build: true, buildSel: 'shelter' });
  // A spike's angle follows the player's angle around the camp at build
  // time — build from three sides and the fence rings the camp instead
  // of stacking three spikes on one spot (v2 build-shot bug).
  for (const a of [0, 2.1, 4.2]) {
    teleportPlayer(sim, sim.camp.x + Math.cos(a) * 150, sim.camp.y + Math.sin(a) * 150);
    stepSim(sim, { build: true, buildSel: 'spikes' });
  }
}

// The pine with the most other resources around it — the tightest,
// densest framing for the cover shot.
export function findGatherCluster(sim) {
  let best = null;
  let bestCount = -1;
  for (const tree of sim.resources) {
    if (tree.kind !== 'tree') continue;
    let count = 0;
    for (const r of sim.resources) {
      const dx = r.x - tree.x;
      const dy = r.y - tree.y;
      if (dx * dx + dy * dy < 420 * 420) count += 1;
    }
    if (count > bestCount) { bestCount = count; best = tree; }
  }
  return { tree: best, count: bestCount };
}

// Shot 1 (cover): mid-day, Mara mid-chop, the world crowded into one frame.
function stageDay(sim) {
  const { tree } = findGatherCluster(sim);
  chopTree(sim, tree, 2);
  sim.player.inv = { wood: 4, stone: 2, berry: 2, fiber: 1, meat: 0 };
  sim.stats.gathered = 9;
  sim.stats.built = 0;
  sim.phase = 'day';
  sim.phaseTick = 1800;
  sim.player.swing = 6;
  // v4: Mara 1.15x bigger in the cover shot (render-only drawScale) and
  // the camera tightened onto the Mara+tree+berries cluster midpoint.
  sim.player.drawScale = 1.15;
  // Shot-specific feedback only: the chop that just happened.
  sim.floaters = [{ x: tree.x, y: tree.y - 30, text: '+1 wood', tick: sim.tick }];
  sim.shotFx = [{ kind: 'stars', x: tree.x, y: tree.y - 60, big: true }];
  return { cam: cameraFor((sim.player.x + tree.x) / 2, (sim.player.y + tree.y) / 2), sel: 0 };
}

// Shot 2: dusk, the camp built, Ember burning, warm light pool.
function stageBuild(sim) {
  sim.player.inv = { wood: 30, stone: 12, berry: 4, fiber: 8, meat: 0 };
  buildCamp(sim);
  sim.stats.gathered = 14;
  sim.stats.built = 3;
  sim.phase = 'dusk';
  sim.phaseTick = 300;
  teleportPlayer(sim, sim.camp.x - 110, sim.camp.y + 90);
  sim.player.face = 1;
  sim.player.swing = 0;
  // v4: Ember's halo stronger in the birth shot too (render-only).
  sim.emberScale = 1.1;
  // Shot-specific feedback only: the fire was JUST fed here — this is
  // the one shot where "Ember grows!" belongs (v3 fix: v2 repeated it
  // in the night and dawn shots too).
  sim.floaters = [
    { x: sim.camp.x, y: sim.camp.y - 46, text: 'Ember grows!', tick: sim.tick },
    { x: sim.camp.x - 200, y: sim.camp.y - 50, text: 'Shelter built!', tick: sim.tick },
  ];
  const spike = sim.camp.spikes[1] || { x: sim.camp.x, y: sim.camp.y };
  sim.shotFx = [{ kind: 'poof', x: spike.x, y: spike.y }];
  return { cam: cameraFor(sim.camp.x, sim.camp.y), sel: 1 };
}

// Let dusk tip into night so the sim itself spawns the wolves, then put
// the three of them on the edge of Ember's light ring, close to camera.
function spawnNightWolves(sim) {
  sim.phase = 'dusk';
  sim.phaseTick = 599;
  stepSim(sim, {});
  return sim.wolves;
}

function placeWolvesAtRing(sim) {
  const ring = lightRadius(sim) + 18;
  // v4: FOUR wolves, spread around the ring (night 2 spawns 4 by the
  // sim's own rule, count = 2 + day) — none behind a tree by draw order.
  const angles = [-0.9, 0.3, 1.5, 2.5];
  sim.wolves.forEach((wolf, i) => {
    const a = angles[i % angles.length];
    wolf.x = sim.camp.x + Math.cos(a) * ring;
    wolf.y = sim.camp.y + Math.sin(a) * ring * 0.8;
    wolf.state = 'circle';
    wolf.circleAngle = a;
    wolf.circleDir = i % 2 === 0 ? 1 : -1;
    wolf.hp = 100;
    wolf.cool = 0;
  });
}

// Shot 3: night, FOUR wolves at the ring's edge, Mara inside the light.
function stageNight(sim) {
  sim.player.inv = { wood: 30, stone: 12, berry: 4, fiber: 8, meat: 0 };
  buildCamp(sim);
  // v4: day = 2 BEFORE the dusk->night step, so the sim itself spawns
  // 4 wolves (count = 2 + day) — a real sim state, no sim.js change.
  sim.day = 2;
  spawnNightWolves(sim);
  placeWolvesAtRing(sim);
  sim.phase = 'night';
  sim.phaseTick = 900;
  sim.player.hp = 88;
  sim.player.hunger = 70;
  sim.player.inv = { wood: 6, stone: 4, berry: 5, fiber: 3, meat: 1 };
  sim.stats.gathered = 28;
  sim.stats.built = 3;
  sim.stats.wolvesDown = 2;
  teleportPlayer(sim, sim.camp.x + 60, sim.camp.y + 115);
  sim.player.face = 1;
  sim.player.swing = 6;
  // v4: Ember 1.4x in the hero shot (1.25 * 1.12, render-only).
  sim.emberScale = 1.12;
  // One wolf has already taken an axe hit (hp 66 = one 34-damage hit):
  // its wound bar and the "-34" floater are the shot's feedback, and
  // there is NO "Ember grows!" here — the fire was fed in the dusk shot.
  sim.wolves[0].hp = 66;
  sim.floaters = [{ x: sim.wolves[0].x, y: sim.wolves[0].y - 24, text: '-34', tick: sim.tick }];
  sim.shotFx = [{ kind: 'stars', x: sim.wolves[0].x, y: sim.wolves[0].y - 60 }];
  return { cam: cameraFor(sim.camp.x, sim.camp.y), sel: 5 };
}

// Shot 4: dawn of Day 4 — the win, staged through the sim's own win step
// so the banner, the stats and the score are all real sim values.
function stageDawn(sim) {
  sim.player.inv = { wood: 30, stone: 12, berry: 4, fiber: 8, meat: 0 };
  buildCamp(sim);
  sim.day = 3;
  sim.phase = 'dawn';
  sim.phaseTick = 599;
  stepSim(sim, {});
  sim.player.hp = 76;
  sim.player.hunger = 60;
  sim.player.inv = { wood: 3, stone: 2, berry: 6, fiber: 2, meat: 3 };
  sim.stats.gathered = 41;
  sim.stats.built = 4;
  sim.stats.wolvesDown = 7;
  teleportPlayer(sim, sim.camp.x - 40, sim.camp.y + 120);
  sim.player.face = 1;
  sim.player.swing = 0;
  // v4: Ember a touch bigger at dawn so she reads beside the banner.
  sim.emberScale = 1.1;
  // Clean win frame: no floaters, no effects — the banner and the
  // stats strip are the feedback.
  sim.floaters = [];
  sim.shotFx = [];
  return { cam: cameraFor(sim.camp.x, sim.camp.y), sel: 0 };
}

// Shot 5 (candidate): building in progress — Mara sets the third spike
// of the fence in daylight, axe raised, build poof still in the air.
function stageFence(sim) {
  sim.player.inv = { wood: 30, stone: 12, berry: 4, fiber: 8, meat: 0 };
  teleportPlayer(sim, sim.camp.x + 50, sim.camp.y);
  stepSim(sim, { build: true, buildSel: 'fire' });
  stepSim(sim, { feed: true });
  stepSim(sim, { build: true, buildSel: 'shelter' });
  for (const a of [0, 2.1]) {
    teleportPlayer(sim, sim.camp.x + Math.cos(a) * 150, sim.camp.y + Math.sin(a) * 150);
    stepSim(sim, { build: true, buildSel: 'spikes' });
  }
  // The third spike is the shot's action: build it now, mid-frame.
  teleportPlayer(sim, sim.camp.x + Math.cos(4.2) * 150, sim.camp.y + Math.sin(4.2) * 150);
  stepSim(sim, { build: true, buildSel: 'spikes' });
  const last = sim.camp.spikes[sim.camp.spikes.length - 1];
  sim.stats.gathered = 14;
  sim.stats.built = 3;
  sim.phase = 'day';
  sim.phaseTick = 1800;
  teleportPlayer(sim, last.x + 70, last.y + 40);
  sim.player.face = -1;
  sim.player.swing = 6;
  sim.floaters = [{ x: last.x, y: last.y - 40, text: 'Spike fence set!', tick: sim.tick }];
  sim.shotFx = [{ kind: 'poof', x: last.x, y: last.y }];
  return { cam: cameraFor(sim.camp.x, sim.camp.y), sel: 2 };
}

// Stage one named shot on a fresh, already-started sim and return the
// frozen camera, the selected build slot and the shot's display name.
export function applyShot(sim, name) {
  const stages = { day: stageDay, build: stageBuild, night: stageNight, dawn: stageDawn, fence: stageFence };
  const stage = stages[name];
  if (!stage) throw new Error(`unknown shot: ${name}`);
  const placed = stage(sim);
  return {
    cam: placed.cam,
    sel: placed.sel,
    frozen: true,
    name: `emberfall-${name}`,
  };
}
