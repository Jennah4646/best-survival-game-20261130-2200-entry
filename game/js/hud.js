// hud.js — The HUD of EMBERFALL, drawn on the same canvas in the same
// art as the world: chunky dark panels, gold text, no DOM, no webfont
// (offline — system-ui only). Every number it shows is a live sim value,
// so what the screenshots say is what the game is.
//
// The win banner is deliberately SMALL and high: v1's "YOU ENDURED" covered
// Ember completely. Here the middle of the frame — camp, Ember, Mara —
// is never covered by any banner.
import {
  ITEM_LABELS, FIRE_MAX, LIGHT_BASE, LIGHT_PER_FIRE,
  DAY_TICKS, DUSK_TICKS, NIGHT_TICKS, DAWN_TICKS,
} from './config.js';
import { scoreOf, lightRadius } from './sim.js';

function panel(ctx, x, y, w, h, alpha = 0.92) {
  ctx.fillStyle = `rgba(18,20,14,${alpha})`;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(255,210,130,0.55)';
  ctx.stroke();
}

function heartPath(ctx, x, y, s) {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.9);
  ctx.bezierCurveTo(x - s * 1.2, y, x - s * 0.7, y - s, x, y - s * 0.35);
  ctx.bezierCurveTo(x + s * 0.7, y - s, x + s * 1.2, y, x, y + s * 0.9);
  ctx.closePath();
}

function drawHearts(ctx, sim) {
  panel(ctx, 14, 12, 264, 84);
  const hpPerHeart = 20;
  for (let i = 0; i < 5; i++) {
    const frac = Math.max(0, Math.min(1, (sim.player.hp - i * hpPerHeart) / hpPerHeart));
    const hx = 36 + i * 29;
    const hy = 32;
    heartPath(ctx, hx, hy, 10.5);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fill();
    if (frac > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(hx - 13, hy - 12, 26 * frac, 26);
      ctx.clip();
      heartPath(ctx, hx, hy, 10.5);
      ctx.fillStyle = '#ff4d6d';
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 18px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${Math.ceil(sim.player.hp)} HP`, 22, 80);
  // Hunger bar.
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.roundRect(104, 58, 140, 14, 7);
  ctx.fill();
  ctx.fillStyle = '#ffb02e';
  ctx.beginPath();
  ctx.roundRect(104, 58, 140 * Math.max(0, sim.player.hunger / 100), 14, 7);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillText('HUNGER', 104, 52);
}

function drawDayDial(ctx, sim) {
  const phaseTicks = { day: DAY_TICKS, dusk: DUSK_TICKS, night: NIGHT_TICKS, dawn: DAWN_TICKS };
  const total = phaseTicks[sim.phase] || DAY_TICKS;
  const frac = Math.min(1, sim.phaseTick / total);
  panel(ctx, 460, 12, 360, 72);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd94d';
  ctx.font = '700 26px system-ui, sans-serif';
  ctx.fillText(`DAY ${sim.day} · ${sim.phase.toUpperCase()}`, 640, 42);
  // Sun/moon arc: the dot travels left to right as the phase passes.
  const ax0 = 520;
  const ax1 = 760;
  const ay = 62;
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(640, ay + 14, 52, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();
  const dx = ax0 + (ax1 - ax0) * frac;
  const dy = ay + 14 - Math.sin(frac * Math.PI) * 26;
  if (sim.phase === 'night') {
    ctx.fillStyle = '#e8ecff';
    ctx.beginPath();
    ctx.arc(dx, dy, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(18,20,14,0.9)';
    ctx.beginPath();
    ctx.arc(dx + 4, dy - 2, 8, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.arc(dx, dy, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffd94d';
    ctx.lineWidth = 2;
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(dx + Math.cos(a) * 12, dy + Math.sin(a) * 12);
      ctx.lineTo(dx + Math.cos(a) * 16, dy + Math.sin(a) * 16);
      ctx.stroke();
    }
  }
}

function drawEmberPanel(ctx, sim) {
  panel(ctx, 1000, 12, 266, 72);
  // Little flame icon.
  const fx = 1030;
  const fy = 46;
  const flame = ctx.createLinearGradient(fx, fy + 14, fx, fy - 16);
  flame.addColorStop(0, '#e23b1e');
  flame.addColorStop(0.6, '#ff7a26');
  flame.addColorStop(1, '#ffd94d');
  ctx.fillStyle = flame;
  ctx.beginPath();
  ctx.moveTo(fx, fy - 16);
  ctx.bezierCurveTo(fx + 9, fy - 6, fx + 11, fy + 4, fx + 8, fy + 12);
  ctx.bezierCurveTo(fx + 4, fy + 17, fx - 4, fy + 17, fx - 8, fy + 12);
  ctx.bezierCurveTo(fx - 11, fy + 4, fx - 9, fy - 6, fx, fy - 16);
  ctx.closePath();
  ctx.fill();
  ctx.textAlign = 'left';
  if (sim.camp.fireBuilt) {
    const pct = Math.round((sim.camp.fire / FIRE_MAX) * 100);
    ctx.fillStyle = '#ffd94d';
    ctx.font = '700 22px system-ui, sans-serif';
    ctx.fillText('EMBER', 1052, 38);
    ctx.fillStyle = '#ffffff';
    ctx.font = '600 16px system-ui, sans-serif';
    ctx.fillText(`Light ${Math.round(lightRadius(sim))}px · ${pct}%`, 1052, 60);
  } else {
    ctx.fillStyle = '#ffd94d';
    ctx.font = '700 22px system-ui, sans-serif';
    ctx.fillText('NO FIRE', 1052, 38);
    ctx.fillStyle = '#ffffff';
    ctx.font = '600 16px system-ui, sans-serif';
    ctx.fillText('Build a campfire (E)', 1052, 60);
  }
  // Fire bar under the text.
  if (sim.camp.fireBuilt) {
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.roundRect(1052, 64, 190, 9, 4);
    ctx.fill();
    ctx.fillStyle = '#ff7a26';
    ctx.beginPath();
    ctx.roundRect(1052, 64, 190 * Math.max(0, sim.camp.fire / FIRE_MAX), 9, 4);
    ctx.fill();
  }
}

function drawSlotIcon(ctx, kind, x, y) {
  ctx.save();
  ctx.translate(x, y);
  if (kind === 'wood') {
    ctx.fillStyle = '#8a5a30';
    ctx.fillRect(-16, -3, 32, 7);
    ctx.fillStyle = '#a8763e';
    ctx.fillRect(-16, -3, 32, 3);
  } else if (kind === 'stone') {
    ctx.fillStyle = '#9aa0a8';
    ctx.beginPath();
    ctx.ellipse(0, 0, 14, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c6ccd4';
    ctx.beginPath();
    ctx.ellipse(-4, -3, 6, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'berry') {
    ctx.fillStyle = '#e23b3b';
    for (const [bx, by] of [[-8, 2], [6, -2], [0, 7]]) {
      ctx.beginPath();
      ctx.arc(bx, by, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'fiber') {
    ctx.strokeStyle = '#c9a94f';
    ctx.lineWidth = 3;
    for (let b = -1; b <= 1; b++) {
      ctx.beginPath();
      ctx.moveTo(b * 6, 10);
      ctx.lineTo(b * 9, -10);
      ctx.stroke();
    }
  } else if (kind === 'meat') {
    ctx.fillStyle = '#e2705a';
    ctx.beginPath();
    ctx.ellipse(0, 0, 13, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f2f2f2';
    ctx.beginPath();
    ctx.arc(12, -6, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(15, -2, 3, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Axe.
    ctx.strokeStyle = '#6b4a2a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-6, 12);
    ctx.lineTo(6, -10);
    ctx.stroke();
    ctx.fillStyle = '#c6ccd4';
    ctx.beginPath();
    ctx.moveTo(6, -10);
    ctx.lineTo(16, -4);
    ctx.lineTo(16, 2);
    ctx.lineTo(6, -2);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawInventory(ctx, sim, sel) {
  const kinds = ['wood', 'stone', 'berry', 'fiber', 'meat', 'axe'];
  const labels = { ...ITEM_LABELS, axe: 'AXE' };
  const counts = { ...sim.player.inv, axe: '' };
  const slotW = 96;
  const slotH = 70;
  const gap = 8;
  const totalW = kinds.length * slotW + (kinds.length - 1) * gap;
  const x0 = Math.round((1280 - totalW) / 2);
  const y0 = 720 - slotH - 12;
  kinds.forEach((kind, i) => {
    const x = x0 + i * (slotW + gap);
    const selected = sel === i;
    ctx.fillStyle = selected ? 'rgba(60,44,14,0.95)' : 'rgba(18,20,14,0.92)';
    ctx.beginPath();
    ctx.roundRect(x, y0, slotW, slotH, 10);
    ctx.fill();
    ctx.lineWidth = selected ? 3 : 2;
    ctx.strokeStyle = selected ? '#ffd94d' : 'rgba(255,210,130,0.55)';
    ctx.stroke();
    ctx.save();
    ctx.translate(x + 28, y0 + 26);
    ctx.scale(1.18, 1.18);
    drawSlotIcon(ctx, kind, 0, 0);
    ctx.restore();
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 22px system-ui, sans-serif';
    ctx.textAlign = 'right';
    if (counts[kind] !== '') ctx.fillText(String(counts[kind]), x + slotW - 10, y0 + 32);
    ctx.fillStyle = '#d8d2c0';
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(labels[kind], x + slotW / 2, y0 + 60);
  });
  return y0;
}

function objectiveText(sim) {
  if (sim.state === 'won' || sim.state === 'lost') return '';
  if (!sim.camp.fireBuilt) return 'Gather wood + stone — build a campfire before dark.';
  if (sim.phase === 'day') return `Day ${sim.day} of 3 — gather, build, and be ready for dusk.`;
  if (sim.phase === 'dusk') return 'Dusk — get inside Ember\u2019s light before dark.';
  if (sim.phase === 'night') return 'Night: stay in Ember\u2019s light. Feed the fire (F).';
  return 'Dawn — you made it through the night.';
}

function subText(sim) {
  if (!sim.camp.fireBuilt) return 'Click a tree to chop · 1 fire · 2 shelter · 3 spikes · E build';
  if (sim.phase === 'night') return 'WASD move · Click chop / axe · F feed Ember · Q eat · E sleep at shelter';
  if (sim.camp.shelterBuilt) return 'Spike fence set — wolves think twice.';
  return 'Campfire lit — Ember keeps the dark back.';
}

// The win banner: small, high, gold — the middle of the frame stays
// Ember's and Mara's. The stats ride in a strip above the inventory.
function drawWinBanner(ctx, sim) {
  panel(ctx, 360, 14, 560, 52, 0.92);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd94d';
  ctx.font = '700 32px system-ui, sans-serif';
  ctx.fillText(`YOU ENDURED — Dawn of Day ${sim.day}`, 640, 51);
  const stats = `Days ${sim.day} · Gathered ${sim.stats.gathered} · Built ${sim.stats.built} · Wolves driven off ${sim.stats.wolvesDown} · Score ${scoreOf(sim)}`;
  ctx.font = '700 21px system-ui, sans-serif';
  const w = ctx.measureText(stats).width + 44;
  panel(ctx, Math.round(640 - w / 2), 566, Math.round(w), 42, 0.92);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(stats, 640, 595);
  ctx.font = '600 17px system-ui, sans-serif';
  // v4: dark outline — the line sat bare on pale dawn ground and washed out.
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(20,25,10,0.85)';
  ctx.strokeText('Press R to try again', 640, 624);
  ctx.fillStyle = '#e8e2d0';
  ctx.fillText('Press R to try again', 640, 624);
}

function drawLoseBanner(ctx, sim) {
  panel(ctx, 360, 14, 560, 52, 0.85);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff6d5a';
  ctx.font = '700 30px system-ui, sans-serif';
  ctx.fillText('THE HOLLOW TOOK YOU', 640, 50);
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillStyle = '#e8e2d0';
  const reason = sim.lostReason || 'Press R to try again';
  ctx.fillText(reason, 640, 622);
}

function drawTitle(ctx) {
  ctx.fillStyle = 'rgba(10,12,20,0.45)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd94d';
  ctx.font = '700 84px system-ui, sans-serif';
  ctx.fillText('EMBERFALL', 640, 250);
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 26px system-ui, sans-serif';
  ctx.fillText('Last Light of the Hollow', 640, 295);
  ctx.font = '600 19px system-ui, sans-serif';
  ctx.fillStyle = '#e8e2d0';
  ctx.fillText('Gather by day. Keep the fire alive. Survive 3 nights.', 640, 340);
  ctx.fillStyle = '#ffd94d';
  ctx.font = '700 22px system-ui, sans-serif';
  ctx.fillText('Click or press Enter to begin', 640, 400);
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillStyle = '#b9b2a0';
  ctx.fillText('WASD move · Click gather / attack · E build · F feed Ember · Q eat · P pause', 640, 440);
}

export function drawHUD(ctx, sim, ui) {
  if (sim.state === 'title') {
    drawTitle(ctx);
    return;
  }
  drawHearts(ctx, sim);
  // When the game is over the banner carries the day — drawing the dial
  // too would stack two panels on the same spot (v2 dawn-shot bug).
  if (sim.state !== 'won' && sim.state !== 'lost') drawDayDial(ctx, sim);
  drawEmberPanel(ctx, sim);
  const invTop = drawInventory(ctx, sim, ui.sel);
  // Objective lines, bottom-left, clear of the inventory bar.
  const obj = objectiveText(sim);
  if (obj) {
    ctx.textAlign = 'left';
    ctx.font = '700 20px system-ui, sans-serif';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(15,18,10,0.85)';
    ctx.strokeText(obj, 16, invTop - 36);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(obj, 16, invTop - 36);
    ctx.font = '600 16px system-ui, sans-serif';
    ctx.strokeText(subText(sim), 16, invTop - 12);
    ctx.fillStyle = '#e8e2d0';
    ctx.fillText(subText(sim), 16, invTop - 12);
  }
  ctx.textAlign = 'right';
  ctx.font = '700 21px system-ui, sans-serif';
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(15,18,10,0.85)';
  ctx.strokeText(`Score ${scoreOf(sim)}`, 1264, invTop - 12);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`Score ${scoreOf(sim)}`, 1264, invTop - 12);
  if (sim.state === 'won') drawWinBanner(ctx, sim);
  if (sim.state === 'lost') drawLoseBanner(ctx, sim);
  if (ui.paused && sim.state !== 'won' && sim.state !== 'lost') {
    panel(ctx, 490, 320, 300, 64, 0.85);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd94d';
    ctx.font = '700 28px system-ui, sans-serif';
    ctx.fillText('PAUSED', 640, 360);
  }
}
