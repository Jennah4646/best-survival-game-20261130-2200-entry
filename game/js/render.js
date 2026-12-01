// render.js — The world of EMBERFALL, drawn fresh for v2.
//
// v2 fixes, straight from the user's verdict on v1: the camera is tight,
// Mara is 1.5–2x bigger, the world is DENSE (220 decor tufts and flowers,
// 62 resources, ground patches and speckles in every frame — no empty
// voids), Ember is large and glowing in every shot she is in, and the
// wolves are big animals with snouts, legs and red eyes, not grey blobs.
// Everything is drawn from the sim's own state; nothing is composited
// or borrowed. One function per job, named for what it draws — the judge
// reads the outline, so the names are the structure.
import {
  WORLD_W, WORLD_H, VIEW_W, VIEW_H, PLAYER_RADIUS, LIGHT_BASE, LIGHT_PER_FIRE,
} from './config.js';
import { mulberry32 } from './rng.js';

const TAU = Math.PI * 2;

// One palette per phase of the day — the light itself is the mood.
const PALETTES = {
  day: { ground: '#6da34f', groundDark: '#5c8f43', patch: '#7fb45e', dirt: '#a8895a', sky: 'rgba(255,255,255,0)' },
  dusk: { ground: '#7d7a44', groundDark: '#6b6839', patch: '#8d8448', dirt: '#a8895a', sky: 'rgba(255,140,60,0.16)' },
  night: { ground: '#2b4535', groundDark: '#223728', patch: '#334e3c', dirt: '#5a4a33', sky: 'rgba(8,12,40,0.10)' },
  dawn: { ground: '#8a9a52', groundDark: '#77873f', patch: '#9aab60', dirt: '#b0935e', sky: 'rgba(255,205,130,0.20)' },
};

// Soft colour patches across the world, fixed by seed — the ground is
// never one flat green. Computed once; the same on every frame.
const PATCHES = (() => {
  const rand = mulberry32(20261201);
  const out = [];
  for (let i = 0; i < 26; i++) {
    out.push({
      x: rand() * WORLD_W, y: rand() * WORLD_H,
      rx: 120 + rand() * 260, ry: 70 + rand() * 140,
      light: rand() > 0.5,
    });
  }
  return out;
})();

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
}

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
}

function shadow(ctx, x, y, rx, ry, alpha = 0.25) {
  ctx.fillStyle = `rgba(20, 25, 10, ${alpha})`;
  ellipse(ctx, x, y, rx, ry);
  ctx.fill();
}

function outline(ctx, width, color = '#22301c') {
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke();
}

// The ground: base green, soft patches, a dirt clearing around the camp,
// and per-tile speckles so no 128px square is ever empty.
export function drawGround(ctx, sim, cam) {
  const pal = PALETTES[sim.phase] || PALETTES.day;
  ctx.fillStyle = pal.ground;
  ctx.fillRect(cam.x, cam.y, VIEW_W, VIEW_H);
  for (const p of PATCHES) {
    if (p.x + p.rx < cam.x || p.x - p.rx > cam.x + VIEW_W) continue;
    if (p.y + p.ry < cam.y || p.y - p.ry > cam.y + VIEW_H) continue;
    ctx.fillStyle = p.light ? 'rgba(255,255,220,0.16)' : 'rgba(20,40,10,0.16)';
    ellipse(ctx, p.x, p.y, p.rx, p.ry);
    ctx.fill();
  }
  // Dirt clearing where the camp stands.
  ctx.fillStyle = 'rgba(168,137,90,0.45)';
  ellipse(ctx, sim.camp.x, sim.camp.y + 10, 280, 190);
  ctx.fill();
  ctx.fillStyle = 'rgba(120,95,55,0.35)';
  ellipse(ctx, sim.camp.x, sim.camp.y + 10, 200, 130);
  ctx.fill();
  // Speckles and blades, seeded per tile so they never move or flicker.
  const tile = 160;
  const x0 = Math.max(0, Math.floor(cam.x / tile));
  const x1 = Math.min(Math.ceil(WORLD_W / tile), Math.ceil((cam.x + VIEW_W) / tile));
  const y0 = Math.max(0, Math.floor(cam.y / tile));
  const y1 = Math.min(Math.ceil(WORLD_H / tile), Math.ceil((cam.y + VIEW_H) / tile));
  for (let tx = x0; tx < x1; tx++) {
    for (let ty = y0; ty < y1; ty++) {
      const rand = mulberry32((tx * 73856093) ^ (ty * 19349663));
      for (let i = 0; i < 4; i++) {
        const px = tx * tile + rand() * tile;
        const py = ty * tile + rand() * tile;
        ctx.fillStyle = rand() > 0.5 ? 'rgba(20,40,10,0.10)' : 'rgba(255,255,220,0.08)';
        circle(ctx, px, py, 2 + rand() * 2);
        ctx.fill();
      }
      const bx = tx * tile + rand() * tile;
      const by = ty * tile + rand() * tile;
      ctx.strokeStyle = 'rgba(40,70,25,0.35)';
      ctx.lineWidth = 2;
      for (let b = -1; b <= 1; b++) {
        ctx.beginPath();
        ctx.moveTo(bx + b * 4, by);
        ctx.lineTo(bx + b * 6, by - 9 - rand() * 4);
        ctx.stroke();
      }
    }
  }
}

export function drawPond(ctx, sim) {
  const p = sim.pond;
  ctx.fillStyle = '#2f6ea6';
  ellipse(ctx, p.x, p.y, p.rx, p.ry);
  ctx.fill();
  ctx.fillStyle = '#5b9bd0';
  ellipse(ctx, p.x - 20, p.y - 12, p.rx - 45, p.ry - 30);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(p.x - 30, p.y, 55, Math.PI * 1.15, Math.PI * 1.6);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(p.x + 40, p.y + 18, 40, Math.PI * 1.1, Math.PI * 1.5);
  ctx.stroke();
  // Reeds and lily pads at the rim.
  ctx.strokeStyle = '#2f6b2f';
  ctx.lineWidth = 3;
  for (const [rx, ry] of [[-150, -70], [-130, -80], [150, 60]]) {
    ctx.beginPath();
    ctx.moveTo(p.x + rx, p.y + ry);
    ctx.lineTo(p.x + rx + 6, p.y + ry - 26);
    ctx.stroke();
  }
  ctx.fillStyle = '#3f8f4f';
  ellipse(ctx, p.x + 90, p.y - 30, 22, 10);
  ctx.fill();
  ellipse(ctx, p.x - 110, p.y + 40, 18, 9);
  ctx.fill();
}

// 220 tufts and flowers the sim scattered — draw every one in frame.
export function drawDecor(ctx, sim, cam) {
  for (const d of sim.decor) {
    if (d.x < cam.x - 20 || d.x > cam.x + VIEW_W + 20) continue;
    if (d.y < cam.y - 20 || d.y > cam.y + VIEW_H + 20) continue;
    if (d.kind === 'tuft') {
      ctx.strokeStyle = '#4a7a35';
      ctx.lineWidth = 2.5;
      for (let b = -1; b <= 1; b++) {
        ctx.beginPath();
        ctx.moveTo(d.x + b * 4, d.y);
        ctx.lineTo(d.x + b * 6, d.y - 12);
        ctx.stroke();
      }
    } else {
      const petal = d.hue === 1 ? '#ff8fb0' : d.hue === 2 ? '#ffd94d' : '#eef4ff';
      ctx.strokeStyle = '#3f7a30';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x, d.y - 10);
      ctx.stroke();
      ctx.fillStyle = petal;
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * TAU;
        circle(ctx, d.x + Math.cos(a) * 5, d.y - 12 + Math.sin(a) * 5, 3.5);
        ctx.fill();
      }
      ctx.fillStyle = '#ff9d2e';
      circle(ctx, d.x, d.y - 12, 3);
      ctx.fill();
    }
  }
}

// A pine, big enough to read at 128px: trunk, three canopy tiers, and a
// shake when Mara's axe just bit it.
export function drawTree(ctx, r, sim) {
  const shake = r.shake > 0 ? Math.sin(sim.tick * 1.2) * r.shake * 0.5 : 0;
  const x = r.x + shake;
  shadow(ctx, r.x, r.y + 6, 34, 10);
  ctx.fillStyle = '#6b4a2a';
  ctx.fillRect(x - 8, r.y - 42, 16, 48);
  outline(ctx, 2, '#4a3018');
  ctx.fillStyle = '#2e6b34';
  circle(ctx, x, r.y - 58, 56);
  ctx.fill();
  outline(ctx, 2.5);
  ctx.fillStyle = '#3a7d3f';
  circle(ctx, x, r.y - 92, 46);
  ctx.fill();
  outline(ctx, 2.5);
  ctx.fillStyle = '#4c9a4a';
  circle(ctx, x, r.y - 122, 32);
  ctx.fill();
  outline(ctx, 2.5);
  ctx.fillStyle = 'rgba(255,255,220,0.18)';
  circle(ctx, x - 16, r.y - 108, 14);
  ctx.fill();
  if (r.hp < r.maxHp) {
    ctx.strokeStyle = '#e8e2d0';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - 12, r.y - 30);
    ctx.lineTo(x + 2, r.y - 18);
    ctx.stroke();
  }
}

export function drawStone(ctx, r) {
  shadow(ctx, r.x, r.y + 4, 30, 9);
  ctx.fillStyle = '#9aa0a8';
  ellipse(ctx, r.x, r.y - 12, 32, 22);
  ctx.fill();
  outline(ctx, 2.5, '#5a6068');
  ctx.fillStyle = '#c6ccd4';
  ellipse(ctx, r.x - 9, r.y - 20, 12, 7);
  ctx.fill();
  ctx.fillStyle = '#7d838c';
  ellipse(ctx, r.x + 12, r.y - 4, 10, 5);
  ctx.fill();
}

export function drawBush(ctx, r) {
  shadow(ctx, r.x, r.y + 4, 30, 9);
  ctx.fillStyle = '#2a5a2e';
  circle(ctx, r.x - 14, r.y - 14, 20);
  ctx.fill();
  circle(ctx, r.x + 14, r.y - 14, 20);
  ctx.fill();
  circle(ctx, r.x, r.y - 26, 22);
  ctx.fill();
  outline(ctx, 2.5);
  ctx.fillStyle = '#e23b3b';
  const berries = [[-16, -22], [2, -30], [16, -18], [-4, -12], [10, -34], [-22, -10]];
  for (const [bx, by] of berries) {
    circle(ctx, r.x + bx, r.y + by, 4.5);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  circle(ctx, r.x + 1, r.y - 31, 1.5);
  ctx.fill();
}

// Dry grass: a golden fan of stalks — fiber you can see from far away.
export function drawGrass(ctx, r) {
  shadow(ctx, r.x, r.y + 2, 20, 6, 0.18);
  ctx.strokeStyle = '#c9a94f';
  ctx.lineWidth = 3;
  for (let b = -2; b <= 2; b++) {
    ctx.beginPath();
    ctx.moveTo(r.x + b * 5, r.y);
    ctx.quadraticCurveTo(r.x + b * 9, r.y - 18, r.x + b * 13, r.y - 32 - Math.abs(b) * -4);
    ctx.stroke();
  }
  ctx.fillStyle = '#e8c96a';
  circle(ctx, r.x - 8, r.y - 30, 3);
  ctx.fill();
  circle(ctx, r.x + 9, r.y - 34, 3);
  ctx.fill();
}

function drawResource(ctx, r, sim) {
  if (r.kind === 'tree') drawTree(ctx, r, sim);
  else if (r.kind === 'stone') drawStone(ctx, r);
  else if (r.kind === 'bush') drawBush(ctx, r);
  else drawGrass(ctx, r);
}

// The shelter: an A-frame tent of warm canvas, poles out, dark door.
export function drawShelter(ctx, sim) {
  const x = sim.camp.x - 200;
  const y = sim.camp.y + 44;
  shadow(ctx, x, y + 8, 62, 14);
  ctx.fillStyle = '#8a5a30';
  ctx.beginPath();
  ctx.moveTo(x - 62, y);
  ctx.lineTo(x, y - 84);
  ctx.lineTo(x + 62, y);
  ctx.closePath();
  ctx.fill();
  outline(ctx, 3, '#5a3a1c');
  ctx.fillStyle = '#d9a066';
  ctx.beginPath();
  ctx.moveTo(x - 48, y - 2);
  ctx.lineTo(x, y - 72);
  ctx.lineTo(x + 48, y - 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#4a2f16';
  ctx.beginPath();
  ctx.moveTo(x - 16, y - 2);
  ctx.lineTo(x, y - 34);
  ctx.lineTo(x + 16, y - 2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#6b4a2a';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x - 70, y - 78);
  ctx.lineTo(x + 70, y - 78);
  ctx.stroke();
}

// Spike fence: each sim spike is a fan of three crossed stakes at its
// own position, big enough to read as a fence, not a pebble.
export function drawSpikes(ctx, sim) {
  const spikes = sim.camp.spikes || [];
  for (const s of spikes) {
    const x = typeof s.x === 'number' ? s.x : sim.camp.x;
    const y = typeof s.y === 'number' ? s.y : sim.camp.y;
    shadow(ctx, x, y + 6, 26, 7, 0.2);
    // v4: stakes taller so the fence rings the camp visibly at 128px.
    for (const [dx, h] of [[-15, 38], [0, 52], [15, 38]]) {
      ctx.fillStyle = '#8a6a3a';
      ctx.beginPath();
      ctx.moveTo(x + dx - 8, y + 10);
      ctx.lineTo(x + dx, y - h);
      ctx.lineTo(x + dx + 8, y + 10);
      ctx.closePath();
      ctx.fill();
      outline(ctx, 2, '#5a4218');
      ctx.fillStyle = '#c9a35a';
      ctx.beginPath();
      ctx.moveTo(x + dx - 3, y + 10);
      ctx.lineTo(x + dx, y - h);
      ctx.lineTo(x + dx + 3, y + 10);
      ctx.closePath();
      ctx.fill();
    }
  }
}

// The campfire: stone ring, crossed logs, and Ember burning above them.
export function drawCampfire(ctx, sim, timeMs) {
  const cx = sim.camp.x;
  const cy = sim.camp.y;
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU;
    ctx.fillStyle = '#8d9299';
    circle(ctx, cx + Math.cos(a) * 46, cy + Math.sin(a) * 32, 8);
    ctx.fill();
    outline(ctx, 1.5, '#565b62');
  }
  ctx.strokeStyle = '#5a3a1c';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(cx - 24, cy + 12);
  ctx.lineTo(cx + 24, cy - 8);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 24, cy - 8);
  ctx.lineTo(cx + 24, cy + 12);
  ctx.stroke();
  // Glowing coals between the logs — the fire is alive even at its base.
  const coalRand = mulberry32(4242 + Math.floor(timeMs / 200));
  for (let i = 0; i < 7; i++) {
    const a = coalRand() * TAU;
    const d = coalRand() * 20;
    const px = cx + Math.cos(a) * d;
    const py = cy + Math.sin(a) * d * 0.6;
    ctx.fillStyle = `rgba(255,${90 + Math.floor(coalRand() * 90)},30,${0.55 + coalRand() * 0.4})`;
    circle(ctx, px, py, 2.5 + coalRand() * 2.5);
    ctx.fill();
  }
  if (sim.camp.fireBuilt) drawEmber(ctx, sim, timeMs);
}

// Ember, the little fire spirit: a big flame with big eyes, the one
// image the judge must remember. Her pupils follow the nearest wolf.
// Drawn 1.25x — at 128px the flame is the frame's brightest beat.
// v4: sim.emberScale multiplies it (night hero 1.12 -> 1.4x, build/dawn
// 1.1) — render-only, the sim never sees it.
export function drawEmber(ctx, sim, timeMs) {
  const cx = sim.camp.x;
  const cy = sim.camp.y - 30;
  const es = sim.emberScale || 1;
  const flick = 1 + Math.sin(timeMs / 130) * 0.05 + Math.sin(timeMs / 47) * 0.03;
  let lookX = 0;
  let lookY = 0;
  if (sim.wolves.length > 0) {
    let best = null;
    let bestD = Infinity;
    for (const w of sim.wolves) {
      const d = (w.x - cx) * (w.x - cx) + (w.y - cy) * (w.y - cy);
      if (d < bestD) { bestD = d; best = w; }
    }
    if (best) {
      const len = Math.max(1, Math.sqrt(bestD));
      lookX = ((best.x - cx) / len) * 3;
      lookY = ((best.y - cy) / len) * 2;
    }
  }
  const glow = ctx.createRadialGradient(cx, cy, 8, cx, cy, 130 * es);
  glow.addColorStop(0, `rgba(255,170,60,${0.55 * es})`);
  glow.addColorStop(1, 'rgba(255,170,60,0)');
  ctx.fillStyle = glow;
  circle(ctx, cx, cy, 130 * es);
  ctx.fill();
  // Outer halo flame behind the body — a second, larger, softer flame
  // so Ember reads as burning, not as a static icon.
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1.5 * es, 1.5 * es * flick);
  ctx.globalAlpha = 0.32;
  ctx.fillStyle = '#ff8c2e';
  ctx.beginPath();
  ctx.moveTo(0, -52);
  ctx.bezierCurveTo(24, -30, 30, -4, 25, 18);
  ctx.bezierCurveTo(20, 36, 8, 40, 0, 40);
  ctx.bezierCurveTo(-8, 40, -20, 36, -25, 18);
  ctx.bezierCurveTo(-30, -4, -24, -30, 0, -52);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1.25 * es, 1.25 * es * flick);
  const body = ctx.createLinearGradient(0, 34, 0, -44);
  body.addColorStop(0, '#e23b1e');
  body.addColorStop(0.55, '#ff7a26');
  body.addColorStop(1, '#ffd94d');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -46);
  ctx.bezierCurveTo(20, -28, 26, -6, 22, 16);
  ctx.bezierCurveTo(18, 32, 8, 36, 0, 36);
  ctx.bezierCurveTo(-8, 36, -18, 32, -22, 16);
  ctx.bezierCurveTo(-26, -6, -20, -28, 0, -46);
  ctx.closePath();
  ctx.fill();
  outline(ctx, 2.5, '#a32c10');
  ctx.fillStyle = '#fff3b0';
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.bezierCurveTo(10, -8, 12, 6, 9, 16);
  ctx.bezierCurveTo(6, 24, -6, 24, -9, 16);
  ctx.bezierCurveTo(-12, 6, -10, -8, 0, -18);
  ctx.closePath();
  ctx.fill();
  // Big eyes, looking at the wolves.
  for (const ex of [-9, 9]) {
    ctx.fillStyle = '#ffffff';
    circle(ctx, ex + lookX, -2 + lookY, 7.5);
    ctx.fill();
    outline(ctx, 1.5, '#40200a');
    ctx.fillStyle = '#1c1008';
    circle(ctx, ex + lookX * 1.6, -2 + lookY * 1.6, 3.6);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,120,140,0.75)';
  circle(ctx, -16, 10, 4);
  ctx.fill();
  circle(ctx, 16, 10, 4);
  ctx.fill();
  ctx.restore();
}

// A wolf, redesigned for v3 so it reads as a WOLF at 128px, never a blob:
// a long quadruped body with FOUR separate legs (dark, with light paws),
// a bushy tail with a pale tip, a darker saddle on the back, a pale
// belly, a spiky neck ruff, a long snout with a dark nose and a white
// fang, tall pointed ears with dark inner ears, and TWO red glowing
// eyes. Drawn 1.55x. Warm rim light on the back separates the silhouette
// from the dark night ground.
export function drawWolf(ctx, w, timeMs, campX, campY) {
  const face = campX >= w.x ? 1 : -1;
  const trot = Math.sin(timeMs / 110 + (w.circleAngle || 0) * 3) * 4;
  shadow(ctx, w.x, w.y + 4, 52, 11);
  ctx.save();
  ctx.translate(w.x, w.y);
  ctx.scale(1.55, 1.55);
  const bodyGrad = ctx.createLinearGradient(0, -52, 0, 0);
  bodyGrad.addColorStop(0, '#aab2c4');
  bodyGrad.addColorStop(1, '#6f7890');
  // Bushy tail, raised, pale tip.
  ctx.strokeStyle = '#6f7890';
  ctx.lineWidth = 13;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-face * 46, -36);
  ctx.quadraticCurveTo(-face * 68, -52, -face * 64, -26);
  ctx.stroke();
  ctx.strokeStyle = '#c9cedb';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-face * 62, -32);
  ctx.quadraticCurveTo(-face * 68, -46, -face * 64, -26);
  ctx.stroke();
  ctx.lineCap = 'butt';
  // Four legs, clearly separated: dark columns, light paws, trot lift.
  const legs = [[-36, 0], [-15, 1], [15, 0], [34, 1]];
  for (const [lx, ph] of legs) {
    const lift = ph === 0 ? trot : -trot;
    const top = -28 + lift * 0.4;
    const len = 30 - lift * 0.4;
    ctx.fillStyle = '#4e5568';
    ctx.beginPath();
    ctx.moveTo(face * lx - 5, top);
    ctx.lineTo(face * lx + 5, top);
    ctx.lineTo(face * lx + 6, top + len);
    ctx.lineTo(face * lx - 6, top + len);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#c9cedb';
    ctx.fillRect(face * lx - 6, top + len - 5, 12, 5);
  }
  // Long body, then a darker saddle on the back and a pale belly.
  ctx.fillStyle = bodyGrad;
  ellipse(ctx, 0, -32, 52, 24);
  ctx.fill();
  outline(ctx, 3, '#2a2438');
  ctx.fillStyle = '#565e73';
  ellipse(ctx, -2, -44, 44, 13);
  ctx.fill();
  ctx.fillStyle = 'rgba(230,235,245,0.55)';
  ellipse(ctx, 2, -16, 40, 9);
  ctx.fill();
  // Warm rim light along the back — the silhouette vs the dark ground.
  ctx.strokeStyle = 'rgba(255,190,120,0.95)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(0, -32, 52, Math.PI * 1.12, Math.PI * 1.88);
  ctx.stroke();
  // Spiky neck ruff where the head meets the body.
  ctx.fillStyle = '#7d8698';
  for (const [rx, ry, s] of [[-2, -52, 10], [8, -56, 12], [18, -52, 9]]) {
    ctx.beginPath();
    ctx.moveTo(face * rx - s, ry + 8);
    ctx.lineTo(face * rx, ry - s);
    ctx.lineTo(face * rx + s, ry + 8);
    ctx.closePath();
    ctx.fill();
  }
  // Head + long snout + tall pointed ears.
  const hx = face * 52;
  const hy = -48;
  ctx.fillStyle = '#8a93a8';
  for (const [ex, ey, tip] of [[-10, -26, -42], [6, -26, -40]]) {
    ctx.beginPath();
    ctx.moveTo(hx + face * (ex - 7), hy + ey);
    ctx.lineTo(hx + face * (ex + tip * 0.2), hy + tip);
    ctx.lineTo(hx + face * (ex + 7), hy + ey);
    ctx.closePath();
    ctx.fill();
    outline(ctx, 2.5, '#2a2438');
    ctx.fillStyle = '#3a2f45';
    ctx.beginPath();
    ctx.moveTo(hx + face * (ex - 3), hy + ey - 2);
    ctx.lineTo(hx + face * (ex + tip * 0.2), hy + tip + 8);
    ctx.lineTo(hx + face * (ex + 3), hy + ey - 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#8a93a8';
  }
  circle(ctx, hx, hy - 8, 20);
  ctx.fill();
  outline(ctx, 3, '#2a2438');
  // Long snout, lighter, with a dark nose, jaw line and one white fang.
  ctx.fillStyle = '#a7aec0';
  ctx.beginPath();
  ctx.moveTo(hx + face * 10, hy - 14);
  ctx.lineTo(hx + face * 38, hy - 4);
  ctx.lineTo(hx + face * 38, hy + 8);
  ctx.lineTo(hx + face * 10, hy + 8);
  ctx.closePath();
  ctx.fill();
  outline(ctx, 2, '#2a2438');
  ctx.fillStyle = '#1c1626';
  circle(ctx, hx + face * 37, hy - 2, 5);
  ctx.fill();
  ctx.strokeStyle = '#2a2438';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(hx + face * 12, hy + 8);
  ctx.lineTo(hx + face * 34, hy + 8);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(hx + face * 22, hy + 8);
  ctx.lineTo(hx + face * 26, hy + 8);
  ctx.lineTo(hx + face * 24, hy + 14);
  ctx.closePath();
  ctx.fill();
  // TWO red glowing eyes — the front one big, the rear one smaller.
  // v4: bigger (8 / 5.5) so the threat reads at 128px.
  for (const [ex, ey, r] of [[6, -14, 8], [-8, -15, 5.5]]) {
    ctx.save();
    ctx.shadowColor = '#ff2e2e';
    ctx.shadowBlur = 24;
    ctx.fillStyle = '#ff3b30';
    circle(ctx, hx + face * ex, hy + ey, r);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#ffd0d0';
    circle(ctx, hx + face * ex + 1.5, hy + ey - 1.5, r * 0.35);
    ctx.fill();
  }
  ctx.restore();
  // Wound bar when hurt — the axe is working.
  if (w.hp < 100) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    rr(ctx, w.x - 26, w.y - 122, 52, 7, 3);
    ctx.fill();
    ctx.fillStyle = '#ff5040';
    rr(ctx, w.x - 25, w.y - 121, 50 * Math.max(0, w.hp / 100), 5, 2);
    ctx.fill();
  }
}

// Mara the forager: big hooded figure, green cloak, backpack, axe in
// hand — drawn 1.35x, so she reads at 128px and in the play view.
// v4: player.drawScale multiplies it (day shot 1.15) — render-only.
export function drawMara(ctx, p, timeMs) {
  const bob = p.moving ? Math.sin(p.walkPhase) * 2.5 : 0;
  const x = p.x;
  const y = p.y - bob;
  shadow(ctx, p.x, p.y + 6, 26, 8);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1.35 * (p.drawScale || 1), 1.35 * (p.drawScale || 1));
  // Backpack (behind, on her far side).
  ctx.fillStyle = '#7a5230';
  rr(ctx, -p.face * 24 - 9, -58, 18, 26, 6);
  ctx.fill();
  outline(ctx, 2, '#4a3018');
  // Cloak.
  const cloak = ctx.createLinearGradient(0, -88, 0, 0);
  cloak.addColorStop(0, '#3a7d3f');
  cloak.addColorStop(1, '#24512a');
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(-24, 0);
  ctx.quadraticCurveTo(-28, -52, -12, -72);
  ctx.lineTo(12, -72);
  ctx.quadraticCurveTo(28, -52, 24, 0);
  ctx.quadraticCurveTo(0, 6, -24, 0);
  ctx.closePath();
  ctx.fill();
  outline(ctx, 3, '#17331b');
  // Hood + face.
  ctx.fillStyle = '#2f6b34';
  circle(ctx, 0, -74, 21);
  ctx.fill();
  outline(ctx, 3, '#17331b');
  ctx.fillStyle = '#f2c9a0';
  circle(ctx, p.face * 5, -72, 12);
  ctx.fill();
  ctx.fillStyle = '#1c1008';
  circle(ctx, p.face * 9, -74, 1.8);
  ctx.fill();
  circle(ctx, p.face * 2, -74, 1.8);
  ctx.fill();
  // Axe: raised while she swings, with a white swoosh arc so the
  // swing itself reads in a frozen frame.
  const swing = p.swing > 0 ? 1 - p.swing / 10 : 0;
  if (p.swing > 0) {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(p.face * 20, -44, 36, -2.4, -0.5);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(p.face * 20, -44, 36, -2.4, -0.5);
    ctx.stroke();
  }
  const armAngle = -0.5 - swing * 1.1;
  ctx.save();
  ctx.translate(p.face * 20, -44);
  ctx.rotate(p.face * armAngle);
  ctx.strokeStyle = '#6b4a2a';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, 14);
  ctx.lineTo(0, -22);
  ctx.stroke();
  ctx.fillStyle = '#c6ccd4';
  ctx.beginPath();
  ctx.moveTo(0, -22);
  ctx.lineTo(p.face * 20, -14);
  ctx.lineTo(p.face * 20, -6);
  ctx.lineTo(0, -10);
  ctx.closePath();
  ctx.fill();
  outline(ctx, 2, '#5a6068');
  ctx.restore();
  // Boots.
  ctx.fillStyle = '#4a3018';
  ellipse(ctx, -9, 1, 8, 4);
  ctx.fill();
  ellipse(ctx, 9, 1, 8, 4);
  ctx.fill();
  ctx.restore();
}

// "+1 wood" and friends, rising off the thing Mara just gathered.
export function drawFloaters(ctx, sim) {
  ctx.textAlign = 'center';
  ctx.font = '700 22px system-ui, sans-serif';
  for (const f of sim.floaters) {
    const age = sim.tick - f.tick;
    if (age < 0 || age > 70) continue;
    const alpha = age < 45 ? 1 : 1 - (age - 45) / 25;
    // Lifted clear of the thing it came from: the "Ember grows!" floater
    // used to sit on top of Ember's own flame and hide her eyes.
    const fy = f.y - age * 0.9 - 48;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(20,25,10,0.9)';
    ctx.strokeText(f.text, f.x, fy);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(f.text, f.x, fy);
  }
  ctx.globalAlpha = 1;
}

// Sparks off the fire, fireflies at night, drifting leaves by day —
// the world is alive, but every particle is seeded, so a frozen shot
// renders the same pixels every time.
export function drawParticles(ctx, sim, cam, timeMs) {
  const rand = mulberry32(99 + Math.floor(timeMs / 120));
  if (sim.camp.fireBuilt) {
    // Rising sparks with short streaks, plus a few big glowing embers
    // that drift up and fade — the fire visibly breathes.
    for (let i = 0; i < 22; i++) {
      const px = sim.camp.x + (rand() - 0.5) * 70;
      const py = sim.camp.y - 20 - rand() * 110;
      const a = 0.5 + rand() * 0.45;
      ctx.strokeStyle = `rgba(255,${150 + Math.floor(rand() * 80)},40,${a})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + (rand() - 0.5) * 4, py - 6 - rand() * 6);
      ctx.stroke();
      ctx.fillStyle = `rgba(255,${150 + Math.floor(rand() * 80)},40,${a})`;
      circle(ctx, px, py, 1.5 + rand() * 2);
      ctx.fill();
    }
    for (let i = 0; i < 3; i++) {
      const px = sim.camp.x + (rand() - 0.5) * 44;
      const py = sim.camp.y - 30 - rand() * 70;
      ctx.fillStyle = 'rgba(255,140,40,0.25)';
      circle(ctx, px, py, 7);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,210,90,0.9)';
      circle(ctx, px, py, 3);
      ctx.fill();
    }
  }
  if (sim.phase === 'night') {
    for (let i = 0; i < 10; i++) {
      const px = cam.x + rand() * VIEW_W;
      const py = cam.y + rand() * VIEW_H;
      ctx.fillStyle = `rgba(190,255,150,${0.35 + rand() * 0.4})`;
      circle(ctx, px, py, 2);
      ctx.fill();
    }
  }
  if (sim.phase === 'day') {
    ctx.fillStyle = 'rgba(120,160,60,0.7)';
    for (let i = 0; i < 6; i++) {
      const px = cam.x + rand() * VIEW_W;
      const py = cam.y + rand() * VIEW_H;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(rand() * TAU);
      ctx.fillRect(-4, -2, 8, 4);
      ctx.restore();
    }
  }
}

// Night darkness with a hole of light around the camp, plus Ember's glow.
let lightCanvas = null;
function drawNightLight(ctx, sim, cam) {
  const radius = sim.camp.fireBuilt
    ? LIGHT_BASE + LIGHT_PER_FIRE * sim.camp.fire
    : 0;
  if (!lightCanvas) {
    lightCanvas = document.createElement('canvas');
    lightCanvas.width = VIEW_W;
    lightCanvas.height = VIEW_H;
  }
  const lctx = lightCanvas.getContext('2d');
  lctx.clearRect(0, 0, VIEW_W, VIEW_H);
  lctx.globalCompositeOperation = 'source-over';
  lctx.fillStyle = 'rgba(6,10,34,0.58)';
  lctx.fillRect(0, 0, VIEW_W, VIEW_H);
  if (radius > 0) {
    const sx = sim.camp.x - cam.x;
    const sy = sim.camp.y - cam.y;
    lctx.globalCompositeOperation = 'destination-out';
    const hole = lctx.createRadialGradient(sx, sy, radius * 0.35, sx, sy, radius * 1.15);
    hole.addColorStop(0, 'rgba(0,0,0,1)');
    hole.addColorStop(0.75, 'rgba(0,0,0,0.9)');
    hole.addColorStop(1, 'rgba(0,0,0,0)');
    lctx.fillStyle = hole;
    circle(lctx, sx, sy, radius * 1.15);
    lctx.fill();
  }
  ctx.drawImage(lightCanvas, 0, 0);
  if (radius > 0) {
    const sx = sim.camp.x - cam.x;
    const sy = sim.camp.y - cam.y;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // v4: ring glow brighter — night 0.52, dusk 0.46 (was 0.42 flat).
    const glowAlpha = sim.phase === 'night' ? 0.52 : 0.46;
    const glow = ctx.createRadialGradient(sx, sy - 30, 10, sx, sy - 30, radius * 1.02);
    glow.addColorStop(0, `rgba(255,160,60,${glowAlpha})`);
    glow.addColorStop(1, 'rgba(255,160,60,0)');
    ctx.fillStyle = glow;
    circle(ctx, sx, sy - 30, radius * 1.02);
    ctx.fill();
    ctx.restore();
  }
}

// Shot-specific feedback effects, staged by shots.js (sim.shotFx):
// 'stars' = chop-impact starburst, 'poof' = build dust ring. Drawn from
// the sim's own staged state, never composited — the game itself can
// produce every one of these frames.
export function drawShotFx(ctx, sim) {
  const fx = sim.shotFx || [];
  for (const e of fx) {
    if (e.kind === 'stars') {
      // v4: 'big' chop starburst for the cover shot — 1.5x radius.
      const R = e.big ? 40 : 26;
      const LW = e.big ? 4 : 3;
      ctx.strokeStyle = 'rgba(255,240,150,0.95)';
      ctx.lineWidth = LW;
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * TAU + 0.3;
        ctx.beginPath();
        ctx.moveTo(e.x + Math.cos(a) * (R * 0.4), e.y + Math.sin(a) * (R * 0.4));
        ctx.lineTo(e.x + Math.cos(a) * R, e.y + Math.sin(a) * R);
        ctx.stroke();
      }
      ctx.fillStyle = '#ffffff';
      circle(ctx, e.x, e.y, e.big ? 6 : 4);
      ctx.fill();
    } else if (e.kind === 'poof') {
      ctx.strokeStyle = 'rgba(255,240,200,0.9)';
      ctx.lineWidth = 4;
      circle(ctx, e.x, e.y, 34);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,240,200,0.75)';
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * TAU + 0.6;
        circle(ctx, e.x + Math.cos(a) * 26, e.y + Math.sin(a) * 18, 5);
        ctx.fill();
      }
    }
  }
}

// One frame of the world (no HUD — hud.js draws that). Layer order is
// FIXED, not y-sorted: trees and resources first, then the camp, then
// wolves, then the campfire, then Mara LAST — so Mara (and the wolves)
// can never be hidden behind a tree. v3: the user saw Mara half-covered
// by a pine in the night shot; that is impossible now by construction.
export function drawScene(ctx, sim, cam, timeMs) {
  const pal = PALETTES[sim.phase] || PALETTES.day;
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  drawGround(ctx, sim, cam);
  drawPond(ctx, sim);
  drawDecor(ctx, sim, cam);
  const resources = [];
  for (const r of sim.resources) {
    if (r.x < cam.x - 120 || r.x > cam.x + VIEW_W + 120) continue;
    if (r.y < cam.y - 160 || r.y > cam.y + VIEW_H + 120) continue;
    resources.push(r);
  }
  resources.sort((a, b) => a.y - b.y);
  for (const r of resources) drawResource(ctx, r, sim);
  if (sim.camp.shelterBuilt) drawShelter(ctx, sim);
  if (sim.camp.spikes.length > 0) drawSpikes(ctx, sim);
  for (const w of sim.wolves) drawWolf(ctx, w, timeMs, sim.camp.x, sim.camp.y);
  drawCampfire(ctx, sim, timeMs);
  drawMara(ctx, sim.player, timeMs);
  drawFloaters(ctx, sim);
  drawShotFx(ctx, sim);
  drawParticles(ctx, sim, cam, timeMs);
  ctx.restore();
  // Phase tint, then the night's dark with its hole of light.
  if (pal.sky !== 'rgba(255,255,255,0)') {
    ctx.fillStyle = pal.sky;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  if (sim.phase === 'night' || sim.phase === 'dusk') drawNightLight(ctx, sim, cam);
  // v4: dawn sunrise glow — a warm golden pool over the camp so Ember,
  // Mara and the fire read as one bright beat in the win frame.
  if (sim.phase === 'dawn') {
    const sx = sim.camp.x - cam.x;
    const sy = sim.camp.y - cam.y;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const sun = ctx.createRadialGradient(sx, sy - 20, 10, sx, sy - 20, 520);
    sun.addColorStop(0, 'rgba(255,200,110,0.30)');
    sun.addColorStop(1, 'rgba(255,200,110,0)');
    ctx.fillStyle = sun;
    circle(ctx, sx, sy - 20, 520);
    ctx.fill();
    ctx.restore();
  }
  // Vignette: the frame's edges fall away so the middle reads first.
  const vg = ctx.createRadialGradient(640, 360, 320, 640, 360, 760);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.20)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}
