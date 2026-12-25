// hud.js — everything drawn over the world: the quest journal, the
// minimap and the full Vale map, prompts, toasts, and the title,
// help and festival screens. The map is painted from the same data
// as the terrain, so it always matches the ground under your feet.

import { WORLD_W, WORLD_H, RIVER, LAKE, SEA_Y, LANDMARKS, ROADS, RUNE_STONES, clamp } from './world.js';

const PANEL = 'rgba(24,34,27,0.82)';
const PARCHMENT = '#fdf6dd';
const GOLD = '#f6c445';

function panel(ctx, x, y, w, h, r = 16) {
  ctx.fillStyle = PANEL;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
  ctx.strokeStyle = 'rgba(246,196,69,0.55)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

function text(ctx, str, x, y, { size = 16, colour = PARCHMENT, weight = 500, align = 'left', font = '"Segoe UI", system-ui, sans-serif' } = {}) {
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.fillStyle = colour;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

// Paint the Vale in miniature inside a box: meadows, pinewood, the
// river and lake, every road, and each landmark with its name.
function paintMap(ctx, state, box, { labels = false, route = true } = {}) {
  const sx = (x) => box.x + (x / WORLD_W) * box.w;
  const sy = (y) => box.y + (y / WORLD_H) * box.h;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(box.x, box.y, box.w, box.h, 14);
  ctx.clip();
  const grad = ctx.createLinearGradient(0, box.y, 0, box.y + box.h);
  grad.addColorStop(0, '#5d8a52');
  grad.addColorStop(1, '#7fb069');
  ctx.fillStyle = grad;
  ctx.fillRect(box.x, box.y, box.w, box.h);
  // pinewood and peaks
  ctx.fillStyle = 'rgba(34,72,48,0.65)';
  ctx.beginPath();
  ctx.ellipse(sx(2750), sy(640), box.w * 0.17, box.h * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8b978c';
  ctx.fillRect(box.x, box.y, box.w, box.h * 0.13);
  ctx.fillStyle = '#f4f7f7';
  for (let i = 0; i < 12; i++) {
    const px = box.x + (i / 11) * box.w;
    ctx.beginPath();
    ctx.moveTo(px - box.w * 0.03, box.y + box.h * 0.13);
    ctx.lineTo(px, box.y + box.h * 0.015);
    ctx.lineTo(px + box.w * 0.03, box.y + box.h * 0.13);
    ctx.closePath();
    ctx.fill();
  }
  // sea, lake, river
  ctx.fillStyle = '#2a7f96';
  ctx.fillRect(box.x, sy(SEA_Y), box.w, box.y + box.h - sy(SEA_Y));
  ctx.fillStyle = '#3d9db0';
  ctx.beginPath();
  ctx.ellipse(sx(LAKE.x), sy(LAKE.y), (LAKE.rx / WORLD_W) * box.w, (LAKE.ry / WORLD_H) * box.h, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3d9db0';
  ctx.lineWidth = Math.max(3, box.w * 0.016);
  ctx.lineCap = 'round';
  ctx.beginPath();
  RIVER.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(sx(x), sy(y)) : ctx.lineTo(sx(x), sy(y))));
  ctx.stroke();
  // roads
  ctx.strokeStyle = '#ecd9a8';
  ctx.lineWidth = Math.max(2, box.w * 0.007);
  for (const road of ROADS) {
    ctx.beginPath();
    road.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(sx(x), sy(y)) : ctx.lineTo(sx(x), sy(y))));
    ctx.stroke();
  }
  // the route to the current objective, dashed in gold
  const target = state.objectiveTarget;
  if (route && target) {
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = Math.max(2.4, box.w * 0.006);
    ctx.setLineDash([7, 6]);
    ctx.lineDashOffset = -state.time * 26;
    ctx.beginPath();
    ctx.moveTo(sx(state.player.x), sy(state.player.y));
    ctx.lineTo(sx(target.x), sy(target.y));
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // shards still lost
  ctx.fillStyle = '#ff8c42';
  for (const shard of state.shards) {
    if (shard.taken) continue;
    const px = sx(shard.x);
    const py = sy(shard.y);
    const r = labels ? 6 : 3.6;
    ctx.beginPath();
    ctx.moveTo(px, py - r); ctx.lineTo(px + r * 0.7, py); ctx.lineTo(px, py + r); ctx.lineTo(px - r * 0.7, py);
    ctx.closePath();
    ctx.fill();
  }
  // landmarks
  for (const lm of LANDMARKS) {
    const px = sx(lm.x);
    const py = sy(lm.y);
    const found = state.discovered.has(lm.id);
    ctx.fillStyle = found ? '#fdf6dd' : 'rgba(253,246,221,0.55)';
    ctx.beginPath();
    ctx.arc(px, py, labels ? 13 : 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8a5a14';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    text(ctx, lm.icon, px, py + 0.5, { size: labels ? 15 : 11, colour: '#5d4226', weight: 700, align: 'center' });
    if (labels) {
      text(ctx, lm.name, px, py + 24, { size: 15, weight: 700, align: 'center', colour: '#fdf6dd' });
    }
  }
  // lantern-moths still at large, teal sparks
  ctx.fillStyle = '#6fc7bd';
  for (const wisp of state.wisps) {
    if (wisp.taken) continue;
    ctx.beginPath(); ctx.arc(sx(wisp.x), sy(wisp.y), labels ? 4.6 : 3, 0, Math.PI * 2); ctx.fill();
  }
  // rune stones, hollow until read
  RUNE_STONES.forEach((stone, i) => {
    const px = sx(stone.x);
    const py = sy(stone.y);
    ctx.strokeStyle = state.runesRead.has(i) ? '#a8e6dc' : 'rgba(253,246,221,0.65)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(px, py - 6); ctx.lineTo(px + 5, py + 5); ctx.lineTo(px - 5, py + 5);
    ctx.closePath(); ctx.stroke();
  });
  // waypoint flag
  if (state.waypoint) {
    const px = sx(state.waypoint.x);
    const py = sy(state.waypoint.y);
    ctx.fillStyle = '#e8763a';
    ctx.beginPath();
    ctx.moveTo(px, py - 12); ctx.lineTo(px + 13, py - 7); ctx.lineTo(px, py - 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#5d4226';
    ctx.fillRect(px - 1.2, py - 12, 2.4, 14);
  }
  // the traveller, as a turning arrow
  const px = sx(state.player.x);
  const py = sy(state.player.y);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(state.player.angle);
  ctx.fillStyle = '#e8763a';
  ctx.strokeStyle = '#fdf6dd';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(11, 0); ctx.lineTo(-7, -7); ctx.lineTo(-3.5, 0); ctx.lineTo(-7, 7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  // objective star, pulsing
  if (target) {
    const tx = sx(target.x);
    const ty = sy(target.y);
    const r = (labels ? 12 : 9) + Math.sin(state.time * 4) * 2.4;
    ctx.fillStyle = GOLD;
    ctx.strokeStyle = '#8a5a14';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const rr = i % 2 === 0 ? r : r * 0.45;
      const vx = tx + Math.cos(a) * rr;
      const vy = ty + Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(vx, vy); else ctx.lineTo(vx, vy);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(246,196,69,0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(box.x, box.y, box.w, box.h, 14);
  ctx.stroke();
}

// ------------------------------------------------------------------- HUD
export function drawHud(ctx, state, view) {
  const { w, h } = view;
  const obj = state.objective;

  // quest journal, top-left
  if (obj) {
    const qx = 18;
    const qy = 18;
    const qw = 372;
    const qh = obj.quest.hint && state.questStep === 2 ? 150 : 106;
    panel(ctx, qx, qy, qw, qh);
    text(ctx, '✦ QUEST', qx + 18, qy + 22, { size: 13, colour: GOLD, weight: 800 });
    text(ctx, obj.quest.title, qx + 18, qy + 47, { size: 21, weight: 800, font: 'Georgia, "Times New Roman", serif' });
    wrapText(ctx, obj.quest.text, qx + 18, qy + 74, qw - 36, 19, 15.5);
    if (obj.progress) {
      text(ctx, obj.progress, qx + qw - 18, qy + 22, { size: 14, colour: '#ffd98a', weight: 700, align: 'right' });
    }
    if (obj.quest.hint && state.questStep === 2) {
      wrapText(ctx, obj.quest.hint, qx + 18, qy + 122, qw - 36, 18, 13.5, 'rgba(253,246,221,0.75)');
    }
    // shard pips
    for (let i = 0; i < 5; i++) {
      const px = qx + qw - 118 + i * 24;
      const py = qy + qh - 20;
      ctx.fillStyle = i < state.shardsHeld ? '#ff8c42' : 'rgba(253,246,221,0.22)';
      ctx.beginPath();
      ctx.moveTo(px, py - 8); ctx.lineTo(px + 6, py); ctx.lineTo(px, py + 8); ctx.lineTo(px - 6, py);
      ctx.closePath();
      ctx.fill();
    }
  }

  // score, clock and discoveries under the journal
  const sy = obj ? (state.questStep === 2 ? 180 : 136) : 18;
  panel(ctx, 18, sy, 372, 44, 12);
  text(ctx, `★ ${state.score}`, 36, sy + 22, { size: 17, weight: 800, colour: GOLD });
  text(ctx, `⏱ ${formatTime(state.elapsed)}`, 138, sy + 22, { size: 16, weight: 600 });
  text(ctx, `⌂ ${state.discovered.size}/${LANDMARKS.length}`, 224, sy + 22, { size: 15, weight: 600 });
  text(ctx, `✿ ${state.wispsCaught}/${state.wisps.length}`, 292, sy + 22, { size: 14.5, weight: 700, colour: '#a8e6dc' });
  text(ctx, `▲ ${state.runesRead.size}/${RUNE_STONES.length}`, 372, sy + 22, { size: 14.5, weight: 700, colour: '#ffd98a', align: 'right' });

  // minimap, top-right, with a compass rose
  const mapW = 252;
  const mapH = 178;
  const mx = w - mapW - 18;
  const my = 18;
  panel(ctx, mx - 8, my - 8, mapW + 16, mapH + 40, 16);
  paintMap(ctx, state, { x: mx, y: my, w: mapW, h: mapH });
  text(ctx, 'EMBERFALL VALE', mx + 4, my + mapH + 17, { size: 12.5, colour: GOLD, weight: 800 });
  text(ctx, 'M — full map', mx + mapW - 4, my + mapH + 17, { size: 12.5, colour: 'rgba(253,246,221,0.75)', align: 'right' });
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.moveTo(mx + mapW - 16, my + 8);
  ctx.lineTo(mx + mapW - 10, my + 24);
  ctx.lineTo(mx + mapW - 22, my + 24);
  ctx.closePath();
  ctx.fill();
  text(ctx, 'N', mx + mapW - 16, my + 33, { size: 11, weight: 800, align: 'center', colour: GOLD });

  // stamina, only while it matters
  if (state.player.stamina < 0.98 && !state.mounted) {
    const bw = 190;
    const bx = w / 2 - bw / 2;
    const by = h - 86;
    panel(ctx, bx - 8, by - 9, bw + 16, 26, 12);
    ctx.fillStyle = 'rgba(253,246,221,0.2)';
    ctx.beginPath(); ctx.roundRect(bx, by, bw, 9, 4.5); ctx.fill();
    ctx.fillStyle = state.player.stamina > 0.25 ? '#9ccc65' : '#e8763a';
    ctx.beginPath(); ctx.roundRect(bx, by, bw * state.player.stamina, 9, 4.5); ctx.fill();
  }

  // speed ribbon while riding
  if (state.mounted) {
    const speed = Math.round(state.cart.speed * 0.09);
    panel(ctx, w / 2 - 108, h - 92, 216, 40, 14);
    text(ctx, `🐴 ${speed} km/h`, w / 2, h - 72, { size: 18, weight: 800, align: 'center', colour: '#ffd98a' });
  }

  // interact prompt
  if (state.prompt) {
    ctx.font = '600 16.5px "Segoe UI", system-ui, sans-serif';
    const pw = ctx.measureText(state.prompt).width + 76;
    panel(ctx, w / 2 - pw / 2, h - 150, pw, 44, 22);
    ctx.fillStyle = GOLD;
    ctx.beginPath(); ctx.roundRect(w / 2 - pw / 2 + 12, h - 142, 30, 28, 8); ctx.fill();
    text(ctx, 'E', w / 2 - pw / 2 + 27, h - 127, { size: 17, weight: 900, align: 'center', colour: '#3a2a10' });
    text(ctx, state.prompt, w / 2 - pw / 2 + 54, h - 127, { size: 16.5, weight: 600 });
  }

  // toast
  if (state.toast && state.time < state.toast.until) {
    const remain = state.toast.until - state.time;
    const alpha = clamp(Math.min(remain, state.toast.until - state.toast.since - remain + 0.4), 0, 1);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '600 17px "Segoe UI", system-ui, sans-serif';
    const tw = Math.min(w - 80, ctx.measureText(state.toast.text).width + 52);
    panel(ctx, w / 2 - tw / 2, h - 216, tw, 50, 16);
    text(ctx, state.toast.text, w / 2, h - 191, { size: 17, weight: 600, align: 'center' });
    ctx.restore();
  }

  // controls ribbon
  panel(ctx, w / 2 - 330, h - 46, 660, 34, 17);
  text(
    ctx,
    'WASD move · Shift sprint · F ember dash · E interact / ride · Click waypoint · M map · H help · N sound',
    w / 2, h - 29, { size: 13.5, align: 'center', colour: 'rgba(253,246,221,0.88)' },
  );

  drawEdgeArrow(ctx, state, view);
}

// A golden arrow at the screen edge pointing at an off-screen goal,
// with the distance in paces — the route is never truly lost.
function drawEdgeArrow(ctx, state, view) {
  const target = state.objectiveTarget;
  if (!target || state.mode !== 'play') return;
  const sx = target.x - view.camX;
  const sy = target.y - view.camY;
  const margin = 74;
  if (sx > margin && sx < view.w - margin && sy > margin && sy < view.h - margin) return;
  const cx = clamp(sx, margin, view.w - margin);
  const cy = clamp(sy, margin + 40, view.h - margin - 30);
  const angle = Math.atan2(sy - view.h / 2, sx - view.w / 2);
  const paces = Math.round(Math.hypot(target.x - state.player.x, target.y - state.player.y) / 10);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = 'rgba(24,34,27,0.85)';
  ctx.beginPath(); ctx.arc(0, 0, 30, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.rotate(angle);
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.moveTo(17, 0); ctx.lineTo(-8, -10); ctx.lineTo(-3, 0); ctx.lineTo(-8, 10);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  text(ctx, `${paces}m`, cx, cy + 44, { size: 13, weight: 800, align: 'center', colour: GOLD });
}

function wrapText(ctx, str, x, y, maxWidth, lineHeight, size, colour = PARCHMENT) {
  ctx.font = `500 ${size}px "Segoe UI", system-ui, sans-serif`;
  const words = str.split(' ');
  let line = '';
  let ly = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      text(ctx, line, x, ly, { size, colour });
      line = word;
      ly += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) text(ctx, line, x, ly, { size, colour });
  return ly;
}

// ------------------------------------------------------------ full map
export function drawBigMap(ctx, state, view) {
  const { w, h } = view;
  ctx.fillStyle = 'rgba(16,24,18,0.72)';
  ctx.fillRect(0, 0, w, h);
  const mapW = Math.min(w - 120, (h - 190) * (WORLD_W / WORLD_H));
  const mapH = mapW * (WORLD_H / WORLD_W);
  const mx = w / 2 - mapW / 2;
  const my = h / 2 - mapH / 2 + 26;
  panel(ctx, mx - 22, my - 78, mapW + 44, mapH + 118, 20);
  text(ctx, '✦  Emberfall Vale  ✦', w / 2, my - 50, {
    size: 30, weight: 800, align: 'center', colour: GOLD,
    font: 'Georgia, "Times New Roman", serif',
  });
  const obj = state.objective;
  if (obj) {
    text(ctx, `${obj.quest.title} — ${obj.quest.text}${obj.progress ? `  (${obj.progress})` : ''}`,
      w / 2, my - 20, { size: 16.5, weight: 600, align: 'center' });
  }
  paintMap(ctx, state, { x: mx, y: my, w: mapW, h: mapH }, { labels: true });
  text(ctx, '★ objective · ◆ lost shard · ⚑ your waypoint · Press M or Esc to return to the road',
    w / 2, my + mapH + 26, { size: 14.5, align: 'center', colour: 'rgba(253,246,221,0.85)' });
}

// ------------------------------------------------------------ screens
export function drawTitle(ctx, state, view) {
  const { w, h } = view;
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(20,32,38,0.42)');
  grad.addColorStop(0.55, 'rgba(20,32,38,0.08)');
  grad.addColorStop(1, 'rgba(16,24,18,0.66)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  const cy = h * 0.34;
  text(ctx, '✦  T H E   L A S T   L A N T E R N   R O A D  ✦', w / 2, cy - 92, {
    size: 15, weight: 800, align: 'center', colour: '#ffd98a',
  });
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 5;
  text(ctx, 'Emberfall Vale', w / 2, cy, {
    size: Math.min(104, w * 0.085), weight: 800, align: 'center', colour: PARCHMENT,
    font: 'Georgia, "Times New Roman", serif',
  });
  ctx.restore();
  text(ctx, 'The shrine fire is out. Five ember shards lie scattered by the roads of the Vale —', w / 2, cy + 62, {
    size: 18.5, align: 'center',
  });
  text(ctx, 'gather them, ride east to the lighthouse, and light the way home.', w / 2, cy + 90, {
    size: 18.5, align: 'center',
  });
  const pulse = 0.72 + Math.sin(state.time * 3) * 0.28;
  ctx.save();
  ctx.globalAlpha = pulse;
  panel(ctx, w / 2 - 190, cy + 128, 380, 56, 28);
  text(ctx, '▶   Click or press Enter to set out', w / 2, cy + 156, {
    size: 19, weight: 800, align: 'center', colour: GOLD,
  });
  ctx.restore();
  const chips = ['7 landmarks', 'horse-cart', 'day → dusk', '12 lantern-moths', '6 rune stones', 'synth music'];
  ctx.font = '700 14px "Segoe UI", system-ui, sans-serif';
  const chipWidths = chips.map((c) => ctx.measureText(c).width + 34);
  let chipX = w / 2 - chipWidths.reduce((a, b) => a + b + 10, -10) / 2;
  chips.forEach((chip, i) => {
    panel(ctx, chipX, cy + 206, chipWidths[i], 36, 18);
    text(ctx, chip, chipX + chipWidths[i] / 2, cy + 224, { size: 14, weight: 700, align: 'center', colour: '#ffd98a' });
    chipX += chipWidths[i] + 10;
  });
  text(ctx, 'WASD / arrows — walk · Shift — sprint · F — ember dash · E — talk, gather, ride the horse-cart', w / 2, h - 84, {
    size: 15.5, align: 'center', colour: 'rgba(253,246,221,0.92)',
  });
  text(ctx, 'Click — plant a waypoint flag · M — map of the Vale · H — help · N — sound on/off', w / 2, h - 56, {
    size: 15.5, align: 'center', colour: 'rgba(253,246,221,0.92)',
  });
}

export function drawHelp(ctx, state, view) {
  const { w, h } = view;
  ctx.fillStyle = 'rgba(16,24,18,0.7)';
  ctx.fillRect(0, 0, w, h);
  const pw = 620;
  const ph = 526;
  const px = w / 2 - pw / 2;
  const py = h / 2 - ph / 2;
  panel(ctx, px, py, pw, ph, 20);
  text(ctx, 'How to wander the Vale', w / 2, py + 46, {
    size: 30, weight: 800, align: 'center', colour: GOLD,
    font: 'Georgia, "Times New Roman", serif',
  });
  const rows = [
    ['WASD / ←↑↓→', 'Walk the roads and meadows'],
    ['Shift', 'Sprint (mind your stamina)'],
    ['F', 'Ember dash — a burst of speed, costs a little stamina'],
    ['E', 'Talk · gather shards · light braziers · ride / leave the horse-cart'],
    ['Mouse click', 'Plant a waypoint flag to navigate by'],
    ['M', 'Open the map of the Vale — route, landmarks, lost shards'],
    ['H / P / Esc', 'Help and pause'],
    ['N', 'Sound on or off'],
  ];
  rows.forEach(([key, desc], i) => {
    const ry = py + 102 + i * 40;
    ctx.fillStyle = 'rgba(246,196,69,0.16)';
    ctx.beginPath(); ctx.roundRect(px + 36, ry - 16, 150, 32, 9); ctx.fill();
    text(ctx, key, px + 111, ry, { size: 15, weight: 800, align: 'center', colour: GOLD });
    text(ctx, desc, px + 206, ry, { size: 15.5 });
  });
  text(ctx, 'Roads are faster than meadows — and the horse-cart is faster still.', w / 2, py + ph - 66, {
    size: 15.5, align: 'center', colour: '#ffd98a', weight: 600,
  });
  text(ctx, 'Catch 12 lantern-moths, read 6 rune stones, pet the sheep. Press H to return.', w / 2, py + ph - 36, {
    size: 14.5, align: 'center', colour: 'rgba(253,246,221,0.85)',
  });
  void state;
}

export function drawWin(ctx, state, view) {
  const { w, h } = view;
  ctx.fillStyle = 'rgba(16,24,18,0.58)';
  ctx.fillRect(0, 0, w, h);
  const pw = 640;
  const ph = 524;
  const px = w / 2 - pw / 2;
  const py = h / 2 - ph / 2;
  panel(ctx, px, py, pw, ph, 22);
  text(ctx, '🔥', w / 2, py + 58, { size: 44, align: 'center' });
  text(ctx, 'The Vale Burns Bright Again', w / 2, py + 118, {
    size: 34, weight: 800, align: 'center', colour: GOLD,
    font: 'Georgia, "Times New Roman", serif',
  });
  text(ctx, 'Braziers lit, shards home, festival begun. Elder Mira is already dancing.', w / 2, py + 158, {
    size: 16.5, align: 'center',
  });
  const rows = [
    ['Final score', `${state.score}`],
    ['Time on the road', formatTime(state.elapsed)],
    ['Landmarks discovered', `${state.discovered.size} / ${LANDMARKS.length}`],
    ['Sheep petted', `${state.sheepPetted}`],
    ['Lantern-moths caught', `${state.wispsCaught} / ${state.wisps.length}`],
    ['Rune stones read', `${state.runesRead.size} / ${RUNE_STONES.length}`],
  ];
  rows.forEach(([k, v], i) => {
    const ry = py + 208 + i * 42;
    text(ctx, k, px + 90, ry, { size: 17, colour: 'rgba(253,246,221,0.85)' });
    text(ctx, v, px + pw - 90, ry, { size: 19, weight: 800, align: 'right', colour: '#ffd98a' });
  });
  const pulse = 0.72 + Math.sin(state.time * 3) * 0.28;
  ctx.save();
  ctx.globalAlpha = pulse;
  panel(ctx, w / 2 - 200, py + ph - 66, 400, 48, 24);
  text(ctx, 'Enter — wander on · R — new errand', w / 2, py + ph - 42, {
    size: 16.5, weight: 800, align: 'center', colour: GOLD,
  });
  ctx.restore();
}
