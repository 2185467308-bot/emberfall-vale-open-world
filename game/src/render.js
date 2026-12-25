// render.js — painting the Vale. The ground is baked once onto an
// off-screen canvas (meadows, river, roads, shore); everything that
// stands up — houses, trees, travellers, the horse-cart — is drawn
// each frame sorted by depth so the world overlaps like a storybook.

import {
  WORLD_W, WORLD_H, RIVER, RIVER_HALF, LAKE, SEA_Y, BRIDGE, DOCK,
  LANDMARKS, ROADS, ROAD_POINTS, HOUSES, NATURE, BRAZIERS, SIGNPOSTS, RUNE_STONES,
  makeRng, dist, clamp,
} from './world.js';

const FLOWER_COLOURS = ['#f6e27a', '#ef8fb5', '#ffffff', '#b79ced'];

// ---------------------------------------------------------------- terrain
let terrainCanvas = null;

function smoothPath(ctx, points) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length - 1; i++) {
    const mx = (points[i][0] + points[i + 1][0]) / 2;
    const my = (points[i][1] + points[i + 1][1]) / 2;
    ctx.quadraticCurveTo(points[i][0], points[i][1], mx, my);
  }
  const last = points[points.length - 1];
  ctx.lineTo(last[0], last[1]);
}

function strokeRoad(ctx, road, width, colour) {
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  smoothPath(ctx, road);
  ctx.stroke();
}

function paintFields(ctx, rng) {
  const fields = [
    [430, 1150, 330, 210, -0.12, '#d9b45c'],
    [470, 1480, 300, 190, 0.08, '#93b95e'],
    [1250, 880, 300, 200, 0.18, '#c9cf6a'],
    [2050, 1560, 340, 200, -0.06, '#d9b45c'],
    [700, 1960, 360, 190, 0.04, '#8fb45f'],
  ];
  for (const [x, y, w, h, rot, colour] of fields) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.roundRect(-w / 2, -h / 2, w, h, 26);
    ctx.fill();
    ctx.clip();
    ctx.strokeStyle = 'rgba(90,70,30,0.18)';
    ctx.lineWidth = 5;
    for (let fx = -w / 2; fx < w / 2; fx += 26) {
      ctx.beginPath();
      ctx.moveTo(fx, -h / 2);
      ctx.lineTo(fx + 30, h / 2);
      ctx.stroke();
    }
    ctx.restore();
    void rng;
  }
}

function paintPeaks(ctx, rng) {
  // The northern range: two ridges of shaded triangles with snow.
  const ridge = (baseY, height, colour, snow) => {
    for (let x = -80; x < WORLD_W + 80; x += 118) {
      const peakH = height * (0.72 + rng() * 0.55);
      const peakX = x + rng() * 50;
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.moveTo(x - 96, baseY);
      ctx.lineTo(peakX, baseY - peakH);
      ctx.lineTo(x + 150, baseY);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.beginPath();
      ctx.moveTo(peakX, baseY - peakH);
      ctx.lineTo(x + 150, baseY);
      ctx.lineTo(peakX + 34, baseY);
      ctx.closePath();
      ctx.fill();
      if (snow) {
        ctx.fillStyle = '#f4f7f7';
        ctx.beginPath();
        ctx.moveTo(peakX - 30, baseY - peakH + 52);
        ctx.lineTo(peakX, baseY - peakH);
        ctx.lineTo(peakX + 32, baseY - peakH + 54);
        ctx.lineTo(peakX + 12, baseY - peakH + 40);
        ctx.lineTo(peakX - 4, baseY - peakH + 58);
        ctx.lineTo(peakX - 18, baseY - peakH + 42);
        ctx.closePath();
        ctx.fill();
      }
    }
  };
  ridge(330, 300, '#7d8b84', true);
  ridge(420, 230, '#67796c', true);
  // scree and boulders at the foot of the range
  ctx.fillStyle = 'rgba(120,124,112,0.5)';
  for (let i = 0; i < 260; i++) {
    const x = rng() * WORLD_W;
    const y = 330 + rng() * 190;
    ctx.beginPath();
    ctx.ellipse(x, y, 4 + rng() * 14, 3 + rng() * 7, rng() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function buildTerrain() {
  if (terrainCanvas) return terrainCanvas;
  const c = document.createElement('canvas');
  c.width = WORLD_W;
  c.height = WORLD_H;
  const ctx = c.getContext('2d');
  const rng = makeRng(987654);

  // meadow base
  const base = ctx.createLinearGradient(0, 0, 0, WORLD_H);
  base.addColorStop(0, '#6f9e5f');
  base.addColorStop(0.45, '#7fb069');
  base.addColorStop(1, '#8fbc6d');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);

  // mottled grass patches
  for (let i = 0; i < 900; i++) {
    const x = rng() * WORLD_W;
    const y = rng() * WORLD_H;
    const r = 40 + rng() * 150;
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,240,170,0.07)' : 'rgba(38,84,46,0.09)';
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.55, rng() * 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // pinewood floor, north-east
  const forest = ctx.createRadialGradient(2720, 640, 80, 2720, 640, 820);
  forest.addColorStop(0, 'rgba(34,72,48,0.55)');
  forest.addColorStop(1, 'rgba(34,72,48,0)');
  ctx.fillStyle = forest;
  ctx.fillRect(1850, 0, 1550, 1500);

  paintFields(ctx, rng);

  // southern sea and shore
  const sea = ctx.createLinearGradient(0, SEA_Y - 60, 0, WORLD_H);
  sea.addColorStop(0, '#57b6b2');
  sea.addColorStop(1, '#22708c');
  ctx.fillStyle = '#ecd9a4';
  ctx.fillRect(0, SEA_Y - 96, WORLD_W, 130);
  ctx.fillStyle = sea;
  ctx.beginPath();
  ctx.moveTo(0, SEA_Y);
  for (let x = 0; x <= WORLD_W; x += 90) ctx.lineTo(x, SEA_Y + Math.sin(x / 240) * 16);
  ctx.lineTo(WORLD_W, WORLD_H);
  ctx.lineTo(0, WORLD_H);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  for (let x = 0; x <= WORLD_W; x += 90) {
    const y = SEA_Y + Math.sin(x / 240) * 16;
    if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Mirror Lake with a sandy rim
  ctx.fillStyle = '#ecd9a4';
  ctx.beginPath();
  ctx.ellipse(LAKE.x, LAKE.y, LAKE.rx + 42, LAKE.ry + 40, 0, 0, Math.PI * 2);
  ctx.fill();
  const lakeGrad = ctx.createRadialGradient(LAKE.x - 120, LAKE.y - 90, 60, LAKE.x, LAKE.y, LAKE.rx);
  lakeGrad.addColorStop(0, '#6fc7bd');
  lakeGrad.addColorStop(0.7, '#3d9db0');
  lakeGrad.addColorStop(1, '#2a7f96');
  ctx.fillStyle = lakeGrad;
  ctx.beginPath();
  ctx.ellipse(LAKE.x, LAKE.y, LAKE.rx, LAKE.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(LAKE.x, LAKE.y, LAKE.rx - 8, LAKE.ry - 8, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  for (let i = 0; i < 42; i++) {
    const x = LAKE.x + (rng() - 0.5) * LAKE.rx * 1.5;
    const y = LAKE.y + (rng() - 0.5) * LAKE.ry * 1.4;
    ctx.beginPath();
    ctx.arc(x, y, 12 + rng() * 26, 0.15 * Math.PI, 0.75 * Math.PI);
    ctx.stroke();
  }

  // the river Sarn
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#e6d29c';
  ctx.lineWidth = RIVER_HALF * 2 + 34;
  smoothPath(ctx, RIVER);
  ctx.stroke();
  ctx.strokeStyle = '#3d9db0';
  ctx.lineWidth = RIVER_HALF * 2;
  smoothPath(ctx, RIVER);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(140,220,214,0.55)';
  ctx.lineWidth = RIVER_HALF * 1.15;
  smoothPath(ctx, RIVER);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 4;
  ctx.setLineDash([26, 44]);
  smoothPath(ctx, RIVER);
  ctx.stroke();
  ctx.setLineDash([]);

  paintPeaks(ctx, rng);

  // windmill hill and shrine terrace
  const hill = ctx.createRadialGradient(600, 640, 30, 600, 640, 330);
  hill.addColorStop(0, 'rgba(240,220,150,0.5)');
  hill.addColorStop(1, 'rgba(240,220,150,0)');
  ctx.fillStyle = hill;
  ctx.fillRect(240, 300, 720, 680);
  ctx.fillStyle = '#cfc4a8';
  ctx.beginPath();
  ctx.ellipse(2780, 690, 250, 128, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#bfb294';
  ctx.beginPath();
  ctx.ellipse(2780, 690, 196, 96, 0, 0, Math.PI * 2);
  ctx.fill();

  // cart roads over everything dry
  for (const road of ROADS) strokeRoad(ctx, road, 66, '#a97e4f');
  for (const road of ROADS) strokeRoad(ctx, road, 56, '#e0c48c');
  for (const road of ROADS) strokeRoad(ctx, road, 42, '#ecd9a8');
  ctx.fillStyle = 'rgba(150,116,72,0.5)';
  for (const [x, y] of ROAD_POINTS) {
    if (rng() > 0.55) continue;
    ctx.beginPath();
    ctx.ellipse(x + (rng() - 0.5) * 40, y + (rng() - 0.5) * 30, 3 + rng() * 5, 2 + rng() * 3, rng() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // wheel ruts
  ctx.strokeStyle = 'rgba(146,110,66,0.35)';
  ctx.lineWidth = 5;
  ctx.setLineDash([30, 26]);
  for (const road of ROADS) { smoothPath(ctx, road); ctx.stroke(); }
  ctx.setLineDash([]);

  // village plaza cobbles
  ctx.fillStyle = '#dcc69c';
  ctx.beginPath();
  ctx.arc(950, 1330, 132, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(146,110,66,0.45)';
  for (const r of [42, 78, 112, 132]) {
    ctx.lineWidth = r === 132 ? 6 : 3;
    ctx.beginPath();
    ctx.arc(950, 1330, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let i = 0; i < 130; i++) {
    const a = rng() * Math.PI * 2;
    const r = Math.sqrt(rng()) * 124;
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,246,220,0.5)' : 'rgba(146,110,66,0.35)';
    ctx.beginPath();
    ctx.ellipse(950 + Math.cos(a) * r, 1330 + Math.sin(a) * r, 6 + rng() * 7, 4 + rng() * 5, a, 0, Math.PI * 2);
    ctx.fill();
  }
  // the village well at the plaza's heart
  ctx.fillStyle = '#8d9299';
  ctx.beginPath(); ctx.arc(950, 1330, 30, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2a5d74';
  ctx.beginPath(); ctx.arc(950, 1330, 21, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#b5533c';
  ctx.beginPath();
  ctx.moveTo(914, 1312); ctx.lineTo(950, 1282); ctx.lineTo(986, 1312); ctx.closePath(); ctx.fill();

  // Sarn Bridge: stone arch and plank deck over the river
  ctx.save();
  ctx.translate(BRIDGE.x, BRIDGE.y);
  ctx.rotate(BRIDGE.angle);
  ctx.fillStyle = 'rgba(30,60,70,0.35)';
  ctx.fillRect(-158, 26, 316, 30);
  ctx.fillStyle = '#9aa0a3';
  ctx.beginPath(); ctx.roundRect(-160, -50, 320, 100, 14); ctx.fill();
  ctx.fillStyle = '#b08954';
  ctx.beginPath(); ctx.roundRect(-152, -42, 304, 84, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(90,60,30,0.55)';
  ctx.lineWidth = 3;
  for (let x = -140; x <= 140; x += 24) {
    ctx.beginPath(); ctx.moveTo(x, -42); ctx.lineTo(x, 42); ctx.stroke();
  }
  ctx.fillStyle = '#7c5a36';
  ctx.fillRect(-156, -52, 312, 9);
  ctx.fillRect(-156, 43, 312, 9);
  ctx.fillStyle = '#5d4226';
  for (let x = -148; x <= 148; x += 37) {
    ctx.fillRect(x, -58, 8, 16);
    ctx.fillRect(x, 42, 8, 16);
  }
  ctx.restore();

  // Gull Harbor dock reaching into the sea
  ctx.fillStyle = '#8a6742';
  ctx.fillRect(DOCK.x - DOCK.w / 2, DOCK.y - 30, DOCK.w, DOCK.h + 30);
  ctx.strokeStyle = 'rgba(70,45,20,0.6)';
  ctx.lineWidth = 3;
  for (let y = DOCK.y - 18; y < DOCK.y + DOCK.h; y += 22) {
    ctx.beginPath();
    ctx.moveTo(DOCK.x - DOCK.w / 2, y);
    ctx.lineTo(DOCK.x + DOCK.w / 2, y);
    ctx.stroke();
  }
  ctx.fillStyle = '#5d4226';
  for (const [px, py] of [[-38, 10], [30, 10], [-38, 120], [30, 120], [-38, 196], [30, 196]]) {
    ctx.beginPath(); ctx.arc(DOCK.x + px, DOCK.y + py, 7, 0, Math.PI * 2); ctx.fill();
  }

  // grass tufts and flower drifts
  ctx.strokeStyle = 'rgba(46,96,52,0.5)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 1500; i++) {
    const x = rng() * WORLD_W;
    const y = 360 + rng() * (WORLD_H - 560);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 3, y - 8);
    ctx.moveTo(x + 4, y);
    ctx.lineTo(x + 6, y - 9);
    ctx.stroke();
  }
  for (const f of NATURE.flowers) {
    ctx.fillStyle = FLOWER_COLOURS[f.c];
    for (let i = 0; i < f.n; i++) {
      const x = f.x + (rng() - 0.5) * 54;
      const y = f.y + (rng() - 0.5) * 34;
      ctx.beginPath(); ctx.arc(x, y, 3.2, 0, Math.PI * 2); ctx.fill();
    }
  }

  terrainCanvas = c;
  return c;
}

// ---------------------------------------------------------------- helpers
function shadow(ctx, x, y, rx, ry, alpha = 0.22) {
  ctx.fillStyle = `rgba(24,44,30,${alpha})`;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function label(ctx, x, y, text, icon) {
  ctx.font = '600 15px "Segoe UI", system-ui, sans-serif';
  const w = ctx.measureText(`${icon} ${text}`).width + 22;
  ctx.fillStyle = 'rgba(26,36,28,0.72)';
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - 15, w, 30, 15);
  ctx.fill();
  ctx.strokeStyle = 'rgba(246,226,122,0.65)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#fdf6dd';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${icon} ${text}`, x, y + 1);
}

function glowDot(ctx, x, y, r, colour, alpha) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, colour);
  g.addColorStop(1, 'rgba(255,180,80,0)');
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------- buildings
function drawHouse(ctx, state, x, y, w, h, roof) {
  shadow(ctx, x + 10, y + h * 0.52, w * 0.58, 20, 0.26);
  // walls
  ctx.fillStyle = '#f2e3c6';
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - h / 2, w, h, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(122,84,50,0.75)';
  ctx.lineWidth = 4;
  ctx.strokeRect(x - w / 2 + 8, y - h / 2 + 8, w - 16, h - 16);
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y);
  ctx.lineTo(x + w / 2, y);
  ctx.stroke();
  // roof: a broad storybook cap with a ridge
  ctx.fillStyle = roof;
  ctx.beginPath();
  ctx.moveTo(x - w / 2 - 18, y - h / 2 + 16);
  ctx.lineTo(x - w * 0.28, y - h / 2 - 52);
  ctx.lineTo(x + w * 0.28, y - h / 2 - 52);
  ctx.lineTo(x + w / 2 + 18, y - h / 2 + 16);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.beginPath();
  ctx.moveTo(x, y - h / 2 - 52);
  ctx.lineTo(x + w * 0.28, y - h / 2 - 52);
  ctx.lineTo(x + w / 2 + 18, y - h / 2 + 16);
  ctx.lineTo(x, y - h / 2 + 16);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(70,40,24,0.5)';
  ctx.lineWidth = 3;
  for (let i = 1; i <= 3; i++) {
    const yy = y - h / 2 - 52 + i * 17;
    ctx.beginPath();
    ctx.moveTo(x - w / 2 - 18 + i * 14, yy);
    ctx.lineTo(x + w / 2 + 18 - i * 14, yy);
    ctx.stroke();
  }
  // chimney
  ctx.fillStyle = '#9a8d84';
  ctx.fillRect(x + w * 0.24, y - h / 2 - 78, 18, 34);
  ctx.fillStyle = '#7c6f66';
  ctx.fillRect(x + w * 0.24 - 3, y - h / 2 - 82, 24, 8);
  // door and glowing windows
  ctx.fillStyle = '#6e4a2a';
  ctx.beginPath();
  ctx.roundRect(x - 13, y + h / 2 - 46, 26, 46, [12, 12, 0, 0]);
  ctx.fill();
  ctx.fillStyle = '#f6e27a';
  ctx.beginPath(); ctx.arc(x + 7, y + h / 2 - 22, 3, 0, Math.PI * 2); ctx.fill();
  for (const wx of [x - w / 2 + 24, x + w / 2 - 24]) {
    if (state.glow > 0.25) glowDot(ctx, wx, y + 8, 42, 'rgba(255,196,92,0.85)', state.glow * 0.5);
    ctx.fillStyle = state.glow > 0.25 ? '#ffd98a' : '#bfe0e4';
    ctx.beginPath();
    ctx.roundRect(wx - 11, y - 4, 22, 24, 4);
    ctx.fill();
    ctx.strokeStyle = '#6e4a2a';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(wx, y - 4); ctx.lineTo(wx, y + 20);
    ctx.moveTo(wx - 11, y + 8); ctx.lineTo(wx + 11, y + 8);
    ctx.stroke();
  }
  // flower boxes
  ctx.fillStyle = '#ef8fb5';
  for (const wx of [x - w / 2 + 24, x + w / 2 - 24]) {
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath(); ctx.arc(wx + i * 9, y + 26, 4, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawWindmill(ctx, state, x, y) {
  shadow(ctx, x + 16, y + 66, 92, 24, 0.26);
  ctx.fillStyle = '#e8dcc0';
  ctx.beginPath();
  ctx.moveTo(x - 52, y + 66);
  ctx.lineTo(x - 34, y - 96);
  ctx.lineTo(x + 34, y - 96);
  ctx.lineTo(x + 52, y + 66);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(122,84,50,0.5)';
  ctx.lineWidth = 3;
  for (const yy of [y + 24, y - 18, y - 58]) {
    const half = 52 - (y + 66 - yy) * 0.11;
    ctx.beginPath(); ctx.moveTo(x - half, yy); ctx.lineTo(x + half, yy); ctx.stroke();
  }
  ctx.fillStyle = '#8a5a3b';
  ctx.beginPath();
  ctx.moveTo(x - 46, y - 92);
  ctx.lineTo(x, y - 152);
  ctx.lineTo(x + 46, y - 92);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#6e4a2a';
  ctx.beginPath();
  ctx.roundRect(x - 14, y + 18, 28, 48, [13, 13, 0, 0]);
  ctx.fill();
  if (state.glow > 0.25) glowDot(ctx, x, y - 44, 40, 'rgba(255,196,92,0.85)', state.glow * 0.5);
  ctx.fillStyle = state.glow > 0.25 ? '#ffd98a' : '#bfe0e4';
  ctx.beginPath(); ctx.roundRect(x - 10, y - 56, 20, 22, 4); ctx.fill();
  // four lattice sails, turning with the wind
  const hubY = y - 104;
  const spin = state.time * (0.55 + state.windmillBoost * 2.4);
  ctx.save();
  ctx.translate(x, hubY);
  ctx.rotate(spin);
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.strokeStyle = '#5d4226';
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -118); ctx.stroke();
    ctx.fillStyle = 'rgba(250,244,222,0.92)';
    ctx.beginPath();
    ctx.moveTo(4, -30); ctx.lineTo(38, -44); ctx.lineTo(38, -112); ctx.lineTo(4, -112);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(122,84,50,0.6)';
    ctx.lineWidth = 2.5;
    for (const yy of [-58, -78, -96]) {
      ctx.beginPath(); ctx.moveTo(4, yy); ctx.lineTo(38, yy - 6); ctx.stroke();
    }
  }
  ctx.restore();
  ctx.fillStyle = '#5d4226';
  ctx.beginPath(); ctx.arc(x, hubY, 11, 0, Math.PI * 2); ctx.fill();
  // grain sacks
  ctx.fillStyle = '#c9a86a';
  for (const [sx, sy] of [[x + 66, y + 54], [x + 88, y + 62], [x + 76, y + 38]]) {
    ctx.beginPath(); ctx.ellipse(sx, sy, 15, 12, 0.3, 0, Math.PI * 2); ctx.fill();
  }
}

function drawLighthouse(ctx, state, x, y) {
  shadow(ctx, x + 14, y + 74, 86, 22, 0.28);
  ctx.fillStyle = '#8d9299';
  for (const [rx, ry, r] of [[-58, 66, 30], [0, 78, 38], [58, 66, 28], [-30, 52, 24], [34, 50, 22]]) {
    ctx.beginPath(); ctx.ellipse(x + rx, y + ry, r, r * 0.6, 0.2, 0, Math.PI * 2); ctx.fill();
  }
  // striped tapered tower
  const bands = ['#f6f1e3', '#c24b3f', '#f6f1e3', '#c24b3f', '#f6f1e3'];
  bands.forEach((colour, i) => {
    const y0 = y + 66 - i * 44;
    const w0 = 46 - i * 4.4;
    const w1 = 46 - (i + 1) * 4.4;
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.moveTo(x - w0, y0);
    ctx.lineTo(x - w1, y0 - 44);
    ctx.lineTo(x + w1, y0 - 44);
    ctx.lineTo(x + w0, y0);
    ctx.closePath();
    ctx.fill();
  });
  ctx.fillStyle = '#31556e';
  ctx.fillRect(x - 34, y - 168, 68, 14);
  ctx.strokeStyle = '#22303a';
  ctx.lineWidth = 3;
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath(); ctx.moveTo(x + i * 10, y - 168); ctx.lineTo(x + i * 10, y - 186); ctx.stroke();
  }
  // lamp room and its slow beam
  const lampY = y - 196;
  const beamA = state.time * 0.45;
  ctx.save();
  ctx.globalAlpha = 0.16 + state.glow * 0.3;
  ctx.fillStyle = '#ffe9a8';
  for (const flip of [0, Math.PI]) {
    ctx.beginPath();
    ctx.moveTo(x, lampY);
    ctx.arc(x, lampY, 430, beamA + flip - 0.13, beamA + flip + 0.13);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  glowDot(ctx, x, lampY, 90, 'rgba(255,220,140,0.95)', 0.35 + state.glow * 0.55);
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath(); ctx.roundRect(x - 17, lampY - 17, 34, 34, 5); ctx.fill();
  ctx.strokeStyle = '#22303a';
  ctx.lineWidth = 4;
  ctx.strokeRect(x - 17, lampY - 17, 34, 34);
  ctx.fillStyle = '#c24b3f';
  ctx.beginPath();
  ctx.moveTo(x - 26, lampY - 18);
  ctx.lineTo(x, lampY - 48);
  ctx.lineTo(x + 26, lampY - 18);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#31556e';
  ctx.beginPath();
  ctx.roundRect(x - 12, y + 22, 24, 44, [11, 11, 0, 0]);
  ctx.fill();
}

function drawCastle(ctx, state, x, y) {
  shadow(ctx, x + 18, y + 96, 230, 34, 0.24);
  const stone = '#a8a49a';
  const stoneDark = '#8b877c';
  const tower = (tx, ty, w, h, broken) => {
    ctx.fillStyle = stone;
    ctx.fillRect(tx - w / 2, ty - h, w, h);
    ctx.fillStyle = stoneDark;
    ctx.fillRect(tx + w / 6, ty - h, w / 3, h);
    ctx.fillStyle = stone;
    const teeth = Math.floor(w / 18);
    for (let i = 0; i < teeth; i++) {
      if (broken && i % 2 === 0) continue;
      ctx.fillRect(tx - w / 2 + i * 18 + 2, ty - h - 16, 12, 16);
    }
    ctx.fillStyle = '#3a3f45';
    ctx.beginPath();
    ctx.roundRect(tx - 7, ty - h + 34, 14, 30, [7, 7, 0, 0]);
    ctx.fill();
  };
  // curtain wall with a gate arch
  ctx.fillStyle = stone;
  ctx.fillRect(x - 210, y + 6, 420, 88);
  ctx.fillStyle = stoneDark;
  ctx.fillRect(x - 210, y + 70, 420, 24);
  for (let i = 0; i < 14; i++) {
    if (i === 5 || i === 10) continue;
    ctx.fillStyle = stone;
    ctx.fillRect(x - 206 + i * 30, y - 12, 18, 18);
  }
  ctx.fillStyle = '#2e3438';
  ctx.beginPath();
  ctx.roundRect(x - 34, y + 30, 68, 64, [32, 32, 0, 0]);
  ctx.fill();
  ctx.strokeStyle = 'rgba(70,66,58,0.5)';
  ctx.lineWidth = 2.5;
  for (let yy = y + 26; yy < y + 92; yy += 20) {
    ctx.beginPath(); ctx.moveTo(x - 210, yy); ctx.lineTo(x + 210, yy); ctx.stroke();
  }
  tower(x - 150, y + 40, 84, 190, true);
  tower(x + 150, y + 40, 84, 214, false);
  tower(x, y + 6, 128, 262, true);
  // banners still flying from the east tower
  const wave = Math.sin(state.time * 3.2) * 6;
  ctx.strokeStyle = '#5d4226';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(x + 150, y - 190); ctx.lineTo(x + 150, y - 238); ctx.stroke();
  ctx.fillStyle = '#b5533c';
  ctx.beginPath();
  ctx.moveTo(x + 150, y - 238);
  ctx.quadraticCurveTo(x + 182, y - 232 + wave, x + 206, y - 224 + wave);
  ctx.quadraticCurveTo(x + 180, y - 214 + wave, x + 150, y - 210);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f6e27a';
  ctx.beginPath(); ctx.arc(x + 168, y - 224 + wave * 0.6, 6, 0, Math.PI * 2); ctx.fill();
  // ivy and rubble
  ctx.fillStyle = 'rgba(66,116,66,0.8)';
  const rng = makeRng(5150);
  for (let i = 0; i < 46; i++) {
    const ix = x - 205 + rng() * 410;
    const iy = y + 16 + rng() * 72;
    ctx.beginPath(); ctx.arc(ix, iy, 4 + rng() * 7, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#97938a';
  for (const [rx, ry, r] of [[-238, 104, 20], [232, 110, 24], [-96, 118, 15], [120, 122, 17]]) {
    ctx.beginPath(); ctx.ellipse(x + rx, y + ry, r, r * 0.62, 0.4, 0, Math.PI * 2); ctx.fill();
  }
}

function drawShrine(ctx, state, x, y) {
  const lit = state.braziersLit.filter(Boolean).length;
  // vermilion gate
  ctx.fillStyle = '#c24b3f';
  ctx.fillRect(x - 92, y + 96, 15, 118);
  ctx.fillRect(x + 77, y + 96, 15, 118);
  ctx.beginPath();
  ctx.roundRect(x - 128, y + 72, 256, 20, 9);
  ctx.fill();
  ctx.fillRect(x - 104, y + 112, 208, 13);
  ctx.fillStyle = '#9c3a30';
  ctx.fillRect(x - 92, y + 96, 6, 118);
  ctx.fillRect(x + 77, y + 96, 6, 118);
  // stone lanterns
  for (const lx of [x - 150, x + 150]) {
    ctx.fillStyle = '#9aa0a3';
    ctx.fillRect(lx - 6, y + 128, 12, 44);
    ctx.beginPath(); ctx.roundRect(lx - 15, y + 104, 30, 26, 4); ctx.fill();
    if (state.glow > 0.2 || lit > 0) glowDot(ctx, lx, y + 117, 46, 'rgba(255,196,92,0.9)', 0.3 + state.glow * 0.4);
    ctx.fillStyle = '#ffd98a';
    ctx.fillRect(lx - 8, y + 110, 16, 14);
    ctx.fillStyle = '#7c8287';
    ctx.beginPath();
    ctx.moveTo(lx - 20, y + 104); ctx.lineTo(lx, y + 86); ctx.lineTo(lx + 20, y + 104);
    ctx.closePath(); ctx.fill();
  }
  // the dais and the great ember crystal
  shadow(ctx, x, y + 62, 96, 24, 0.26);
  ctx.fillStyle = '#8d9299';
  ctx.beginPath(); ctx.ellipse(x, y + 46, 92, 30, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#a8adb2';
  ctx.beginPath(); ctx.ellipse(x, y + 34, 70, 23, 0, 0, Math.PI * 2); ctx.fill();
  const bob = Math.sin(state.time * 1.6) * 7;
  const cy = y - 66 + bob;
  const power = 0.25 + lit * 0.3;
  glowDot(ctx, x, cy, 150 + lit * 60, 'rgba(255,150,60,0.9)', power * (0.55 + state.glow * 0.4));
  const crystal = ctx.createLinearGradient(x, cy - 74, x, cy + 74);
  crystal.addColorStop(0, '#ffd98a');
  crystal.addColorStop(0.5, '#ff8c42');
  crystal.addColorStop(1, '#c24b3f');
  ctx.fillStyle = crystal;
  ctx.beginPath();
  ctx.moveTo(x, cy - 78);
  ctx.lineTo(x + 34, cy - 8);
  ctx.lineTo(x + 16, cy + 66);
  ctx.lineTo(x - 16, cy + 66);
  ctx.lineTo(x - 34, cy - 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.beginPath();
  ctx.moveTo(x, cy - 78);
  ctx.lineTo(x + 15, cy - 8);
  ctx.lineTo(x, cy + 40);
  ctx.lineTo(x - 15, cy - 8);
  ctx.closePath();
  ctx.fill();
  // orbiting sparks when the fire is lit
  if (lit > 0) {
    ctx.fillStyle = '#ffcf7a';
    for (let i = 0; i < lit * 5; i++) {
      const a = state.time * 1.4 + (i / (lit * 5)) * Math.PI * 2;
      const r = 66 + Math.sin(state.time * 2 + i) * 14;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * r, cy + Math.sin(a) * r * 0.42, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawBrazier(ctx, state, x, y, lit) {
  shadow(ctx, x, y + 16, 30, 9, 0.25);
  ctx.fillStyle = '#4a4f55';
  ctx.beginPath();
  ctx.moveTo(x - 24, y - 6);
  ctx.lineTo(x + 24, y - 6);
  ctx.lineTo(x + 13, y + 14);
  ctx.lineTo(x - 13, y + 14);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(x - 4, y + 12, 8, 16);
  if (!lit) {
    ctx.fillStyle = '#6b6f66';
    ctx.beginPath(); ctx.ellipse(x, y - 8, 19, 6, 0, 0, Math.PI * 2); ctx.fill();
    return;
  }
  glowDot(ctx, x, y - 26, 86, 'rgba(255,150,60,0.95)', 0.5 + state.glow * 0.4);
  const flicker = Math.sin(state.time * 11 + x) * 4;
  const flame = ctx.createLinearGradient(x, y - 62, x, y - 4);
  flame.addColorStop(0, '#ffe9a8');
  flame.addColorStop(0.55, '#ff8c42');
  flame.addColorStop(1, '#c24b3f');
  ctx.fillStyle = flame;
  ctx.beginPath();
  ctx.moveTo(x - 17, y - 6);
  ctx.quadraticCurveTo(x - 19, y - 38, x + flicker, y - 64);
  ctx.quadraticCurveTo(x + 19, y - 38, x + 17, y - 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,246,200,0.9)';
  ctx.beginPath();
  ctx.moveTo(x - 8, y - 6);
  ctx.quadraticCurveTo(x - 7, y - 26, x + flicker * 0.6, y - 40);
  ctx.quadraticCurveTo(x + 8, y - 24, x + 8, y - 6);
  ctx.closePath();
  ctx.fill();
}

function drawHarbor(ctx, state, x, y) {
  // crates, barrels and nets on the quay
  const crate = (cx, cy, s) => {
    ctx.fillStyle = '#b08954';
    ctx.fillRect(cx - s / 2, cy - s / 2, s, s);
    ctx.strokeStyle = '#7c5a36';
    ctx.lineWidth = 3;
    ctx.strokeRect(cx - s / 2, cy - s / 2, s, s);
    ctx.beginPath();
    ctx.moveTo(cx - s / 2, cy - s / 2); ctx.lineTo(cx + s / 2, cy + s / 2);
    ctx.moveTo(cx + s / 2, cy - s / 2); ctx.lineTo(cx - s / 2, cy + s / 2);
    ctx.stroke();
  };
  shadow(ctx, x - 90, y + 40, 120, 20, 0.22);
  crate(x - 130, y + 6, 46);
  crate(x - 82, y + 14, 38);
  crate(x - 112, y - 30, 36);
  crate(x + 128, y + 22, 42);
  for (const [bx, by] of [[x + 84, y + 30], [x + 112, y + 44], [x - 176, y + 26]]) {
    ctx.fillStyle = '#8a5a3b';
    ctx.beginPath(); ctx.ellipse(bx, by, 17, 21, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#5d4226';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(bx, by - 8, 16, 6, 0, 0, Math.PI); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(bx, by + 9, 16, 6, 0, 0, Math.PI); ctx.stroke();
  }
  // harbor bell on its post — ringable, and proud of it
  ctx.fillStyle = '#6e4a2a';
  ctx.fillRect(x - 196, y - 66, 10, 96);
  ctx.fillRect(x - 196, y - 74, 58, 10);
  const swing = Math.sin(state.time * 2.2) * (state.bellSwing > 0 ? 0.5 : 0.06);
  ctx.save();
  ctx.translate(x - 152, y - 64);
  ctx.rotate(swing);
  ctx.fillStyle = '#d9a441';
  ctx.beginPath();
  ctx.moveTo(-13, 26);
  ctx.quadraticCurveTo(-12, 2, 0, -4);
  ctx.quadraticCurveTo(12, 2, 13, 26);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath(); ctx.arc(0, 30, 5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // boats bobbing by the dock
  const boat = (bx, by, hull, sail, phase) => {
    const bobY = Math.sin(state.time * 1.5 + phase) * 4;
    ctx.save();
    ctx.translate(bx, by + bobY);
    ctx.rotate(Math.sin(state.time * 1.1 + phase) * 0.03);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.ellipse(0, 26, 62, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#5d4226';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(0, 8); ctx.lineTo(0, -104); ctx.stroke();
    ctx.fillStyle = sail;
    ctx.beginPath();
    ctx.moveTo(4, -100);
    ctx.quadraticCurveTo(52, -58, 6, -14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.moveTo(-4, -92);
    ctx.quadraticCurveTo(-40, -56, -5, -16);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = hull;
    ctx.beginPath();
    ctx.moveTo(-64, -4);
    ctx.lineTo(64, -4);
    ctx.lineTo(42, 26);
    ctx.lineTo(-42, 26);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(-64, -4, 128, 8);
    ctx.restore();
  };
  boat(x - 118, y + 196, '#31556e', '#f2e3c6', 0.4);
  boat(x + 132, y + 232, '#b5533c', '#fdf6dd', 2.2);
  boat(x + 268, y + 168, '#4f7d6a', '#f2e3c6', 4.1);
}

function drawStable(ctx, x, y) {
  shadow(ctx, x + 8, y + 52, 120, 20, 0.24);
  ctx.fillStyle = '#8a6742';
  ctx.fillRect(x - 104, y - 38, 12, 92);
  ctx.fillRect(x + 92, y - 38, 12, 92);
  ctx.fillRect(x - 104, y + 8, 208, 9);
  ctx.fillStyle = '#a9743f';
  ctx.beginPath();
  ctx.moveTo(x - 128, y - 34);
  ctx.lineTo(x, y - 88);
  ctx.lineTo(x + 128, y - 34);
  ctx.lineTo(x + 104, y - 34);
  ctx.lineTo(x, y - 74);
  ctx.lineTo(x - 104, y - 34);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#d9b45c';
  for (const [hx, hy] of [[x - 66, y + 38], [x - 34, y + 46], [x + 58, y + 42]]) {
    ctx.beginPath(); ctx.ellipse(hx, hy, 24, 15, 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(146,110,40,0.6)';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(hx, hy, 15, 9, 0.2, 0, Math.PI * 2); ctx.stroke();
  }
  // fence running east
  ctx.fillStyle = '#7c5a36';
  for (let i = 0; i < 5; i++) ctx.fillRect(x + 128 + i * 44, y + 6, 8, 40);
  ctx.fillRect(x + 124, y + 14, 190, 7);
  ctx.fillRect(x + 124, y + 32, 190, 7);
}

function drawSignpost(ctx, x, y) {
  shadow(ctx, x, y + 4, 20, 6, 0.22);
  ctx.fillStyle = '#6e4a2a';
  ctx.fillRect(x - 4, y - 58, 8, 62);
  ctx.fillStyle = '#b08954';
  ctx.beginPath(); ctx.roundRect(x - 34, y - 62, 62, 17, 4); ctx.fill();
  ctx.beginPath(); ctx.roundRect(x - 24, y - 42, 56, 16, 4); ctx.fill();
  ctx.fillStyle = '#5d4226';
  ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('→ →', x - 3, y - 53);
  ctx.fillText('← ←', x + 4, y - 33);
}

// ---------------------------------------------------------------- nature
function drawTree(ctx, state, tree) {
  const { x, y, s, pine, hue } = tree;
  const sway = Math.sin(state.time * 1.3 + tree.sway) * 2.2;
  shadow(ctx, x + 12 * s, y + 6, 34 * s, 11 * s, 0.24);
  ctx.fillStyle = '#6e4a2a';
  ctx.fillRect(x - 4.5 * s, y - 26 * s, 9 * s, 28 * s);
  if (pine) {
    const greens = ['#2e5d43', '#35704e', '#3f8259'];
    for (let i = 0; i < 3; i++) {
      const w = (52 - i * 13) * s;
      const ty = y - (24 + i * 30) * s;
      ctx.fillStyle = greens[i];
      ctx.beginPath();
      ctx.moveTo(x - w / 2 + sway * (i * 0.5), ty);
      ctx.lineTo(x + sway * (i + 1) * 0.6, ty - 44 * s);
      ctx.lineTo(x + w / 2 + sway * (i * 0.5), ty);
      ctx.closePath();
      ctx.fill();
    }
    return;
  }
  const base = hue > 0.82 ? '#c97b3d' : hue > 0.62 ? '#5d9c59' : '#4c8a4f';
  const light = hue > 0.82 ? '#e09a52' : '#79b96a';
  const blobs = [
    [0, -58, 34], [-26, -42, 25], [26, -42, 26], [-12, -74, 24], [14, -76, 22],
  ];
  for (const [bx, by, r] of blobs) {
    ctx.fillStyle = base;
    ctx.beginPath();
    ctx.arc(x + bx * s + sway, y + by * s, r * s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = light;
  for (const [bx, by, r] of [[-14, -72, 17], [16, -60, 14], [-30, -48, 11]]) {
    ctx.beginPath();
    ctx.arc(x + bx * s + sway, y + by * s, r * s, 0, Math.PI * 2);
    ctx.fill();
  }
  if (hue > 0.9) {
    ctx.fillStyle = '#d9534f';
    for (const [ax, ay] of [[-20, -52], [8, -80], [26, -44], [-4, -38]]) {
      ctx.beginPath(); ctx.arc(x + ax * s + sway, y + ay * s, 3.6 * s, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawRock(ctx, rock) {
  const { x, y, s, rot } = rock;
  shadow(ctx, x + 6 * s, y + 6 * s, 22 * s, 8 * s, 0.22);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = '#92989c';
  ctx.beginPath();
  ctx.moveTo(-22 * s, 8 * s);
  ctx.lineTo(-12 * s, -14 * s);
  ctx.lineTo(6 * s, -20 * s);
  ctx.lineTo(22 * s, -4 * s);
  ctx.lineTo(16 * s, 10 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.beginPath();
  ctx.moveTo(-12 * s, -14 * s);
  ctx.lineTo(6 * s, -20 * s);
  ctx.lineTo(8 * s, -2 * s);
  ctx.lineTo(-6 * s, 2 * s);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------- people
// One little traveller body, dressed by options: cloak colour, hat,
// scale, walk phase. The player adds a scarf and a lantern.
export function drawPerson(ctx, x, y, opts) {
  const {
    cloak = '#2e7d7b', hat = 'hood', face = 1, phase = 0, moving = false,
    scale = 1, scarf = null, lantern = false, staff = false, beard = false,
    skin = '#f0c297', hair = '#5d3a22', seated = false,
  } = opts;
  const s = scale;
  const bob = moving && !seated ? Math.abs(Math.sin(phase)) * 3.4 * s : Math.sin(phase * 0.4) * 0.8 * s;
  const swing = moving && !seated ? Math.sin(phase) * 9 * s : 0;
  if (!seated) shadow(ctx, x, y + 3, 17 * s, 6 * s, 0.28);
  ctx.save();
  ctx.translate(x, y - bob);
  ctx.scale(face * s, s);
  // legs and boots
  if (!seated) {
    ctx.strokeStyle = '#4a3b2c';
    ctx.lineWidth = 6.5;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-4, -16); ctx.lineTo(-4 + swing, -1); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(5, -16); ctx.lineTo(5 - swing, -1); ctx.stroke();
  }
  // cloak body
  const cloakGrad = ctx.createLinearGradient(0, -52, 0, -8);
  cloakGrad.addColorStop(0, cloak);
  cloakGrad.addColorStop(1, shade(cloak, -34));
  ctx.fillStyle = cloakGrad;
  ctx.beginPath();
  ctx.moveTo(-13, -10);
  ctx.quadraticCurveTo(-16, -38, -8, -50);
  ctx.lineTo(9, -50);
  ctx.quadraticCurveTo(16, -36, 13, -10);
  ctx.quadraticCurveTo(0, -4, -13, -10);
  ctx.closePath();
  ctx.fill();
  // belt and satchel
  ctx.fillStyle = '#6e4a2a';
  ctx.fillRect(-11, -26, 23, 5);
  ctx.fillStyle = '#b08954';
  ctx.beginPath(); ctx.roundRect(-16, -24, 11, 13, 3); ctx.fill();
  // arms
  ctx.strokeStyle = shade(cloak, -18);
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(8, -44); ctx.lineTo(13 - swing * 0.7, -24); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-8, -44); ctx.lineTo(-13 + swing * 0.7, -24); ctx.stroke();
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.arc(13 - swing * 0.7, -22, 3.6, 0, Math.PI * 2); ctx.fill();
  if (staff) {
    ctx.strokeStyle = '#6e4a2a';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(16, -66); ctx.lineTo(18, -2); ctx.stroke();
    ctx.fillStyle = '#ff8c42';
    ctx.beginPath(); ctx.arc(16, -69, 5.5, 0, Math.PI * 2); ctx.fill();
  }
  if (lantern) {
    const lx = 17 - swing * 0.7;
    const ly = -16;
    glowDot(ctx, lx, ly, 46, 'rgba(255,205,110,0.95)', 0.5);
    ctx.fillStyle = '#3a3f45';
    ctx.beginPath(); ctx.roundRect(lx - 6, ly - 8, 12, 16, 3); ctx.fill();
    ctx.fillStyle = '#ffd98a';
    ctx.fillRect(lx - 3.5, ly - 5, 7, 10);
  }
  // head
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.arc(1, -59, 10.5, 0, Math.PI * 2); ctx.fill();
  if (beard) {
    ctx.fillStyle = '#e8e2d4';
    ctx.beginPath();
    ctx.moveTo(-7, -56);
    ctx.quadraticCurveTo(1, -38, 10, -56);
    ctx.quadraticCurveTo(1, -50, -7, -56);
    ctx.fill();
  }
  // eyes
  ctx.fillStyle = '#2b2118';
  ctx.beginPath(); ctx.arc(5.5, -60, 1.7, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(-1.5, -60, 1.7, 0, Math.PI * 2); ctx.fill();
  if (hat === 'hood') {
    ctx.fillStyle = shade(cloak, -12);
    ctx.beginPath();
    ctx.arc(0, -61, 13.5, Math.PI * 0.95, Math.PI * 2.05);
    ctx.quadraticCurveTo(12, -48, 7, -46);
    ctx.lineTo(-9, -46);
    ctx.quadraticCurveTo(-14, -50, -13, -61);
    ctx.fill();
    ctx.fillStyle = hair;
    ctx.beginPath(); ctx.arc(2, -66, 7.5, Math.PI, Math.PI * 2); ctx.fill();
  } else if (hat === 'bun') {
    ctx.fillStyle = '#d8d2c4';
    ctx.beginPath(); ctx.arc(0, -66, 9.5, Math.PI, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(-8, -72, 5.5, 0, Math.PI * 2); ctx.fill();
  } else if (hat === 'cap') {
    ctx.fillStyle = shade(cloak, -26);
    ctx.beginPath(); ctx.arc(0, -64, 11, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillRect(2, -66, 15, 4.5);
  } else if (hat === 'scarf') {
    ctx.fillStyle = '#f2e3c6';
    ctx.beginPath(); ctx.arc(0, -63, 12, Math.PI * 0.9, Math.PI * 2.1); ctx.fill();
    ctx.fillRect(-12, -62, 6, 16);
  } else {
    ctx.fillStyle = hair;
    ctx.beginPath(); ctx.arc(0, -65, 10, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  }
  if (scarf) {
    const flutter = Math.sin(phase * 1.7) * 3 + (moving ? 5 : 0);
    ctx.fillStyle = scarf;
    ctx.beginPath();
    ctx.roundRect(-9, -52, 21, 7, 3.5);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-8, -47);
    ctx.quadraticCurveTo(-20 - flutter, -40, -24 - flutter, -28 + Math.sin(phase * 2.3) * 3);
    ctx.lineTo(-13, -32);
    ctx.quadraticCurveTo(-11, -40, -6, -44);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

// Darken or lighten a #rrggbb colour by an amount.
export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp((n >> 16) + amt, 0, 255);
  const g = clamp(((n >> 8) & 0xff) + amt, 0, 255);
  const b = clamp((n & 0xff) + amt, 0, 255);
  return `rgb(${r},${g},${b})`;
}

// ---------------------------------------------------------------- animals
function drawAnimal(ctx, state, a) {
  const { x, y, face, phase, moving } = a;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(face, 1);
  if (a.kind === 'sheep') {
    shadow(ctx, 0, 4, 24, 8, 0.24);
    ctx.strokeStyle = '#5a4a3a';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    const sw = moving ? Math.sin(phase) * 5 : 0;
    ctx.beginPath(); ctx.moveTo(-13, -8); ctx.lineTo(-13 + sw, 3); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(13, -8); ctx.lineTo(13 - sw, 3); ctx.stroke();
    ctx.fillStyle = '#f6f1e3';
    for (const [bx, by, r] of [[-14, -20, 14], [0, -26, 17], [14, -20, 14], [0, -15, 15]]) {
      ctx.beginPath(); ctx.arc(bx, by, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#e6ddc8';
    ctx.beginPath(); ctx.arc(-6, -30, 10, 0, Math.PI * 2); ctx.fill();
    const graze = moving ? 0 : Math.max(0, Math.sin(state.time * 0.8 + phase)) * 9;
    ctx.fillStyle = '#4a3b2c';
    ctx.beginPath(); ctx.ellipse(26, -18 + graze, 9, 7.5, 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(20, -25 + graze, 6, 4, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(29, -20 + graze, 1.8, 0, Math.PI * 2); ctx.fill();
  } else if (a.kind === 'deer') {
    shadow(ctx, 0, 5, 28, 9, 0.24);
    const bound = moving ? Math.abs(Math.sin(phase)) * 7 : 0;
    ctx.translate(0, -bound);
    ctx.strokeStyle = '#8a5f3d';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    const sw = moving ? Math.sin(phase) * 11 : 0;
    ctx.beginPath(); ctx.moveTo(-17, -16); ctx.lineTo(-19 + sw, 4); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(17, -16); ctx.lineTo(19 - sw, 4); ctx.stroke();
    ctx.fillStyle = '#a9743f';
    ctx.beginPath(); ctx.ellipse(0, -26, 27, 15, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f2e3c6';
    for (const [sx, sy] of [[-12, -30], [2, -24], [12, -32]]) {
      ctx.beginPath(); ctx.arc(sx, sy, 3.4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = '#a9743f';
    ctx.lineWidth = 10;
    ctx.beginPath(); ctx.moveTo(20, -32); ctx.lineTo(34, -52); ctx.stroke();
    ctx.fillStyle = '#a9743f';
    ctx.beginPath(); ctx.ellipse(39, -55, 10, 7, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#6e4a2a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(34, -61); ctx.lineTo(28, -78); ctx.moveTo(31, -70); ctx.lineTo(22, -74);
    ctx.moveTo(40, -62); ctx.lineTo(38, -80); ctx.moveTo(39, -72); ctx.lineTo(46, -78);
    ctx.stroke();
    ctx.fillStyle = '#2b2118';
    ctx.beginPath(); ctx.arc(43, -57, 1.9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f6f1e3';
    ctx.beginPath(); ctx.arc(-27, -30, 6, 0, Math.PI * 2); ctx.fill();
  } else {
    // duck, with a wake
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(-16, 3, 12 + Math.sin(state.time * 3 + phase) * 3, 0.4, 2.4); ctx.stroke();
    ctx.fillStyle = '#f6f1e3';
    ctx.beginPath(); ctx.ellipse(0, -4, 17, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e0d6bc';
    ctx.beginPath(); ctx.ellipse(-3, -7, 10, 6, -0.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3f7d5a';
    ctx.beginPath(); ctx.arc(15, -14, 7.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e8a33d';
    ctx.beginPath();
    ctx.moveTo(21, -15); ctx.lineTo(30, -12.5); ctx.lineTo(21, -10.5);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2b2118';
    ctx.beginPath(); ctx.arc(17, -16, 1.6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- the cart
function drawCart(ctx, state) {
  const cart = state.cart;
  const speedNorm = clamp(cart.speed / 472, 0, 1);
  shadow(ctx, cart.x + 8, cart.y + 30, 96, 26, 0.26);
  ctx.save();
  ctx.translate(cart.x, cart.y);
  ctx.rotate(cart.angle);
  // horse, ahead of the shafts
  const trot = state.time * (4 + speedNorm * 9);
  const legSwing = speedNorm > 0.03 ? Math.sin(trot) * 15 : 0;
  ctx.save();
  ctx.translate(88, 0);
  ctx.strokeStyle = '#6b4a30';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-24, 12); ctx.lineTo(-28 + legSwing, 34); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(26, 12); ctx.lineTo(30 - legSwing, 34); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-18, 14); ctx.lineTo(-14 - legSwing, 36); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(32, 14); ctx.lineTo(36 + legSwing, 36); ctx.stroke();
  const bodyGrad = ctx.createLinearGradient(0, -30, 0, 18);
  bodyGrad.addColorStop(0, '#96683f');
  bodyGrad.addColorStop(1, '#7a5230');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath(); ctx.ellipse(0, -6, 46, 24, 0, 0, Math.PI * 2); ctx.fill();
  // neck and head, lowered when pulling hard
  const dip = speedNorm * 7;
  ctx.strokeStyle = '#8a5f3d';
  ctx.lineWidth = 21;
  ctx.beginPath(); ctx.moveTo(34, -14); ctx.lineTo(62, -34 + dip); ctx.stroke();
  ctx.fillStyle = '#96683f';
  ctx.beginPath(); ctx.ellipse(76, -34 + dip, 19, 10.5, 0.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#6b4a30';
  ctx.beginPath(); ctx.ellipse(90, -26 + dip, 8, 6.5, 0.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(58, -48 + dip); ctx.lineTo(64, -62 + dip); ctx.lineTo(70, -47 + dip);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#2b2118';
  ctx.beginPath(); ctx.arc(72, -38 + dip, 2.4, 0, Math.PI * 2); ctx.fill();
  // mane and tail
  ctx.strokeStyle = '#4a3220';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(56, -50 + dip);
  ctx.quadraticCurveTo(38, -38, 30, -18);
  ctx.stroke();
  const tailSway = Math.sin(state.time * 3.4) * 8;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(-44, -16);
  ctx.quadraticCurveTo(-62, 2 + tailSway * 0.4, -58 + tailSway, 30);
  ctx.stroke();
  // saddle blanket and harness
  ctx.fillStyle = '#b5533c';
  ctx.beginPath(); ctx.roundRect(-14, -30, 30, 20, 5); ctx.fill();
  ctx.fillStyle = '#f6e27a';
  ctx.fillRect(-14, -14, 30, 4);
  ctx.restore();
  // shafts
  ctx.strokeStyle = '#6e4a2a';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-6, -20); ctx.lineTo(56, -14); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-6, 22); ctx.lineTo(56, 16); ctx.stroke();
  // cart bed with cargo
  ctx.fillStyle = '#8a6742';
  ctx.beginPath(); ctx.roundRect(-64, -34, 74, 68, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(70,45,20,0.55)';
  ctx.lineWidth = 3;
  for (const yy of [-18, 0, 18]) {
    ctx.beginPath(); ctx.moveTo(-64, yy); ctx.lineTo(10, yy); ctx.stroke();
  }
  ctx.fillStyle = '#b08954';
  ctx.beginPath(); ctx.roundRect(-58, -30, 34, 30, 4); ctx.fill();
  ctx.strokeRect(-58, -30, 34, 30);
  ctx.fillStyle = '#c9a86a';
  ctx.beginPath(); ctx.ellipse(-38, 16, 17, 13, 0.2, 0, Math.PI * 2); ctx.fill();
  if (state.shardsHeld > 0) {
    glowDot(ctx, -42, -14, 44, 'rgba(255,150,60,0.95)', 0.55);
    ctx.fillStyle = '#ff8c42';
    ctx.beginPath();
    ctx.moveTo(-42, -28); ctx.lineTo(-33, -14); ctx.lineTo(-42, -2); ctx.lineTo(-51, -14);
    ctx.closePath(); ctx.fill();
  }
  // bench and the rider
  ctx.fillStyle = '#6e4a2a';
  ctx.fillRect(-2, -30, 12, 60);
  if (state.mounted) {
    ctx.save();
    ctx.translate(4, 6);
    ctx.rotate(-cart.angle);
    drawPerson(ctx, 0, -14, {
      cloak: '#2e7d7b', hat: 'hood', face: Math.cos(cart.angle) >= 0 ? 1 : -1,
      phase: state.player.walkPhase, moving: false, scarf: '#e8763a', seated: true,
    });
    ctx.restore();
    // reins
    ctx.strokeStyle = 'rgba(60,40,22,0.8)';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(14, -12); ctx.quadraticCurveTo(80, -26, 150, -30); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(14, 8); ctx.quadraticCurveTo(80, 2, 150, -18); ctx.stroke();
  }
  // wheels
  for (const wy of [-40, 40]) {
    ctx.save();
    ctx.translate(-30, wy);
    ctx.fillStyle = '#5d4226';
    ctx.beginPath(); ctx.arc(0, 0, 19, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8a6742';
    ctx.beginPath(); ctx.arc(0, 0, 14.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#5d4226';
    ctx.lineWidth = 3.5;
    for (let i = 0; i < 4; i++) {
      const a = cart.wheel + (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * -13, Math.sin(a) * -13);
      ctx.lineTo(Math.cos(a) * 13, Math.sin(a) * 13);
      ctx.stroke();
    }
    ctx.fillStyle = '#d9a441';
    ctx.beginPath(); ctx.arc(0, 0, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- shards
function drawShard(ctx, state, shard, index) {
  if (shard.taken) return;
  const bob = Math.sin(state.time * 2.2 + index * 1.7) * 6;
  const y = shard.y - 34 + bob;
  glowDot(ctx, shard.x, y, 78, 'rgba(255,150,60,0.95)', 0.55 + Math.sin(state.time * 3 + index) * 0.15);
  // light pillar so a shard can be spotted down the road
  const pillar = ctx.createLinearGradient(0, y - 150, 0, y);
  pillar.addColorStop(0, 'rgba(255,170,80,0)');
  pillar.addColorStop(1, 'rgba(255,170,80,0.34)');
  ctx.fillStyle = pillar;
  ctx.fillRect(shard.x - 7, y - 150, 14, 150);
  shadow(ctx, shard.x, shard.y + 4, 20, 7, 0.25);
  ctx.strokeStyle = 'rgba(255,190,100,0.8)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(shard.x, shard.y + 4, 24 + Math.sin(state.time * 3 + index) * 5, 9, 0, 0, Math.PI * 2);
  ctx.stroke();
  const grad = ctx.createLinearGradient(shard.x, y - 26, shard.x, y + 26);
  grad.addColorStop(0, '#ffe9a8');
  grad.addColorStop(0.55, '#ff8c42');
  grad.addColorStop(1, '#c24b3f');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(shard.x, y - 27);
  ctx.lineTo(shard.x + 14, y);
  ctx.lineTo(shard.x, y + 27);
  ctx.lineTo(shard.x - 14, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath();
  ctx.moveTo(shard.x, y - 27);
  ctx.lineTo(shard.x + 7, y);
  ctx.lineTo(shard.x, y + 12);
  ctx.lineTo(shard.x - 7, y);
  ctx.closePath();
  ctx.fill();
}

// A lantern-moth: two teal wings around a warm glowing body, with a
// soft halo so it reads from across a meadow at dusk.
function drawWisp(ctx, state, wisp) {
  const bob = Math.sin(state.time * 3.1 + wisp.phase * 4) * 7;
  const x = wisp.x;
  const y = wisp.y - 44 + bob;
  glowDot(ctx, x, y, 62, 'rgba(111,199,189,0.9)', 0.5 + state.glow * 0.35);
  const flap = Math.sin(state.time * 14 + wisp.phase * 6) * 0.55;
  ctx.fillStyle = 'rgba(168,230,220,0.92)';
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(side * (0.5 + flap));
    ctx.beginPath();
    ctx.ellipse(side * 13, -3, 14, 6.5, side * 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath(); ctx.arc(x, y, 5.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff7dd';
  ctx.beginPath(); ctx.arc(x, y, 2.4, 0, Math.PI * 2); ctx.fill();
  // sparkle trail
  ctx.fillStyle = 'rgba(111,199,189,0.75)';
  for (let i = 1; i <= 3; i++) {
    const tx = x - Math.cos(wisp.phase) * i * 13;
    const ty = y + i * 7 + Math.sin(state.time * 4 + i * 2) * 3;
    ctx.beginPath(); ctx.arc(tx, ty, 2.6 - i * 0.5, 0, Math.PI * 2); ctx.fill();
  }
}

// A rune stone: weathered standing stone, teal runes that glow once
// read, moss at its foot.
function drawRuneStone(ctx, state, stone, index) {
  const read = state.runesRead.has(index);
  shadow(ctx, stone.x + 8, stone.y + 6, 30, 10, 0.26);
  ctx.fillStyle = '#7e8a8d';
  ctx.beginPath();
  ctx.moveTo(stone.x - 24, stone.y + 8);
  ctx.lineTo(stone.x - 17, stone.y - 62);
  ctx.quadraticCurveTo(stone.x, stone.y - 82, stone.x + 16, stone.y - 64);
  ctx.lineTo(stone.x + 24, stone.y + 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.beginPath();
  ctx.moveTo(stone.x - 17, stone.y - 62);
  ctx.quadraticCurveTo(stone.x, stone.y - 82, stone.x + 4, stone.y - 66);
  ctx.lineTo(stone.x - 4, stone.y + 8);
  ctx.lineTo(stone.x - 24, stone.y + 8);
  ctx.closePath();
  ctx.fill();
  if (read) glowDot(ctx, stone.x, stone.y - 40, 58, 'rgba(111,199,189,0.85)', 0.4);
  ctx.strokeStyle = read ? '#a8e6dc' : 'rgba(60,80,82,0.75)';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  const pulse = read ? 0.75 + Math.sin(state.time * 2.4 + index) * 0.25 : 1;
  ctx.save();
  ctx.globalAlpha = pulse;
  for (let r = 0; r < 3; r++) {
    const ry = stone.y - 56 + r * 19;
    ctx.beginPath();
    ctx.moveTo(stone.x, ry - 7);
    ctx.lineTo(stone.x, ry + 7);
    ctx.moveTo(stone.x, ry - 7);
    ctx.lineTo(stone.x + (r % 2 ? -9 : 9), ry);
    ctx.moveTo(stone.x, ry);
    ctx.lineTo(stone.x + (r % 2 ? 9 : -9), ry + 6);
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = 'rgba(76,138,79,0.8)';
  ctx.beginPath(); ctx.ellipse(stone.x - 16, stone.y + 8, 17, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(stone.x + 18, stone.y + 9, 13, 5, 0, 0, Math.PI * 2); ctx.fill();
}

// ---------------------------------------------------------------- particles
function drawParticles(ctx, state) {
  for (const p of state.particles) {
    const t = 1 - p.life / p.maxLife;
    ctx.save();
    ctx.globalAlpha = clamp(t, 0, 1);
    if (p.kind === 'puff' || p.kind === 'smoke') {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1.6 - t * 0.6), 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'heart') {
      ctx.fillStyle = p.color;
      ctx.translate(p.x, p.y);
      ctx.scale(p.size / 10, p.size / 10);
      ctx.beginPath();
      ctx.moveTo(0, 6);
      ctx.bezierCurveTo(-11, -3, -6, -12, 0, -6);
      ctx.bezierCurveTo(6, -12, 11, -3, 0, 6);
      ctx.fill();
    } else if (p.kind === 'confetti') {
      ctx.fillStyle = p.color;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.life * 7 + p.size);
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
    } else if (p.kind === 'leaf') {
      ctx.fillStyle = p.color;
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.sin(p.life * 5) * 1.2);
      ctx.beginPath();
      ctx.ellipse(0, 0, p.size, p.size * 0.5, 0.6, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * t + 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

// ---------------------------------------------------------------- the frame
export function drawWorld(ctx, state, view) {
  const { w, h, camX, camY } = view;
  ctx.drawImage(buildTerrain(), camX, camY, w, h, 0, 0, w, h);
  ctx.save();
  ctx.translate(-camX, -camY);

  const onScreen = (x, y, pad = 220) =>
    x > camX - pad && x < camX + w + pad && y > camY - pad && y < camY + h + pad;

  // river foam drifting downstream
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  for (let i = 0; i < 26; i++) {
    const t = ((state.time * 0.016 + i / 26) % 1) * (RIVER.length - 1);
    const seg = Math.floor(t);
    const f = t - seg;
    const x = RIVER[seg][0] + (RIVER[seg + 1][0] - RIVER[seg][0]) * f + Math.sin(i * 7.3) * 34;
    const y = RIVER[seg][1] + (RIVER[seg + 1][1] - RIVER[seg][1]) * f;
    if (!onScreen(x, y, 60)) continue;
    ctx.beginPath();
    ctx.ellipse(x, y, 13, 4.5, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // waypoint flag the player planted with a click
  if (state.waypoint && onScreen(state.waypoint.x, state.waypoint.y)) {
    const { x, y } = state.waypoint;
    ctx.strokeStyle = 'rgba(246,226,122,0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(x, y, 26 + Math.sin(state.time * 4) * 5, 10, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#6e4a2a';
    ctx.fillRect(x - 2, y - 52, 4, 52);
    ctx.fillStyle = '#e8763a';
    const flap = Math.sin(state.time * 6) * 4;
    ctx.beginPath();
    ctx.moveTo(x + 2, y - 52);
    ctx.lineTo(x + 34, y - 44 + flap);
    ctx.lineTo(x + 2, y - 34);
    ctx.closePath();
    ctx.fill();
  }

  // depth-sorted standees
  const drawables = [];
  for (const tree of NATURE.trees) {
    if (onScreen(tree.x, tree.y)) drawables.push({ y: tree.y, draw: () => drawTree(ctx, state, tree) });
  }
  for (const rock of NATURE.rocks) {
    if (onScreen(rock.x, rock.y)) drawables.push({ y: rock.y, draw: () => drawRock(ctx, rock) });
  }
  for (const [x, y, hw, hh, roof] of HOUSES) {
    if (onScreen(x, y, 320)) drawables.push({ y: y + hh / 2, draw: () => drawHouse(ctx, state, x, y, hw, hh, roof) });
  }
  drawables.push({ y: 676, draw: () => drawWindmill(ctx, state, 600, 610) });
  drawables.push({ y: 1614, draw: () => drawLighthouse(ctx, state, 3120, 1540) });
  drawables.push({ y: 564, draw: () => drawCastle(ctx, state, 1180, 470) });
  drawables.push({ y: 700, draw: () => drawShrine(ctx, state, 2780, 620) });
  drawables.push({ y: 2130, draw: () => drawHarbor(ctx, state, 1450, 2050) });
  drawables.push({ y: 1470, draw: () => drawStable(ctx, 1218, 1418) });
  BRAZIERS.forEach((b, i) => {
    drawables.push({ y: b.y + 16, draw: () => drawBrazier(ctx, state, b.x, b.y, state.braziersLit[i]) });
  });
  for (const sign of SIGNPOSTS) {
    if (onScreen(sign.x, sign.y)) drawables.push({ y: sign.y, draw: () => drawSignpost(ctx, sign.x, sign.y) });
  }
  state.shards.forEach((shard, i) => {
    if (!shard.taken && onScreen(shard.x, shard.y)) {
      drawables.push({ y: shard.y, draw: () => drawShard(ctx, state, shard, i) });
    }
  });
  RUNE_STONES.forEach((stone, i) => {
    if (onScreen(stone.x, stone.y)) {
      drawables.push({ y: stone.y, draw: () => drawRuneStone(ctx, state, stone, i) });
    }
  });
  for (const wisp of state.wisps) {
    if (!wisp.taken && onScreen(wisp.x, wisp.y)) {
      drawables.push({ y: wisp.y + 30, draw: () => drawWisp(ctx, state, wisp) });
    }
  }
  for (const a of state.animals) {
    if (onScreen(a.x, a.y)) drawables.push({ y: a.y, draw: () => drawAnimal(ctx, state, a) });
  }
  for (const npc of state.npcs) {
    if (!onScreen(npc.x, npc.y)) continue;
    drawables.push({
      y: npc.y,
      draw: () => {
        if (npc.id === 'elder' || npc.id === 'keeper') {
          const bobY = npc.y - 92 + Math.sin(state.time * 3) * 5;
          ctx.fillStyle = '#f6c445';
          ctx.font = '900 30px "Segoe UI", system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(state.questStep === 0 || state.questStep === 4 ? '!' : '…', npc.x, bobY);
        }
        drawPerson(ctx, npc.x, npc.y, {
          cloak: npc.cloak, hat: npc.hat, face: npc.face, phase: npc.phase,
          moving: npc.moving, scale: npc.small ? 0.72 : 1,
          staff: npc.id === 'elder', beard: npc.id === 'keeper',
          hair: npc.id === 'elder' ? '#d8d2c4' : '#5d3a22',
        });
        if (dist(npc.x, npc.y, state.player.x, state.player.y) < 210) {
          label(ctx, npc.x, npc.y - (npc.small ? 66 : 88), npc.name, '✿');
        }
        if (state.time < npc.bubbleUntil && npc.bubbleText) {
          ctx.font = '500 15px "Segoe UI", system-ui, sans-serif';
          const tw = Math.min(330, ctx.measureText(npc.bubbleText).width + 26);
          ctx.fillStyle = 'rgba(253,246,221,0.96)';
          ctx.beginPath();
          ctx.roundRect(npc.x - tw / 2, npc.y - 148, tw, 38, 12);
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(npc.x - 8, npc.y - 110);
          ctx.lineTo(npc.x + 8, npc.y - 110);
          ctx.lineTo(npc.x, npc.y - 96);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#3a2e20';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(npc.bubbleText, npc.x, npc.y - 128, tw - 18);
        }
      },
    });
  }
  drawables.push({ y: state.cart.y + 26, draw: () => drawCart(ctx, state) });
  if (!state.mounted) {
    const p = state.player;
    drawables.push({
      y: p.y,
      draw: () => drawPerson(ctx, p.x, p.y, {
        cloak: '#2e7d7b', hat: 'hood', face: p.face, phase: p.walkPhase,
        moving: p.moving, scarf: '#e8763a', lantern: state.glow > 0.35,
      }),
    });
  }
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.draw();

  drawParticles(ctx, state);

  // the shrine answers lit braziers with a pillar of ember light
  const litCount = state.braziersLit.filter(Boolean).length;
  if (litCount > 0 && onScreen(2780, 620, 700)) {
    const beamH = 240 + litCount * 130;
    const beam = ctx.createLinearGradient(0, 600 - beamH, 0, 600);
    beam.addColorStop(0, 'rgba(255,170,80,0)');
    beam.addColorStop(1, `rgba(255,170,80,${0.1 + litCount * 0.07})`);
    ctx.fillStyle = beam;
    const bw = 26 + litCount * 12 + Math.sin(state.time * 2.6) * 4;
    ctx.fillRect(2780 - bw / 2, 600 - beamH, bw, beamH);
    glowDot(ctx, 2780, 596, 90 + litCount * 34, 'rgba(255,150,60,0.95)', 0.35 + litCount * 0.13);
  }

  // drifting cloud shadows: big soft pools of shade sliding over the
  // meadows, so the light itself feels alive
  for (let i = 0; i < 5; i++) {
    const cx = camX + (((i * 617 + state.time * (16 + i * 4)) % (w + 900)) - 450);
    const cy = camY + ((i * 389 + Math.sin(state.time * 0.05 + i * 2.4) * 60) % (h + 300)) - 150;
    const r = 240 + (i % 3) * 110;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, 'rgba(38,64,52,0.16)');
    g.addColorStop(1, 'rgba(38,64,52,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(cx, cy, r, r * 0.52, 0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // pollen and seed-fluff drifting on the breeze, always
  ctx.fillStyle = 'rgba(255,246,200,0.8)';
  for (let i = 0; i < 34; i++) {
    const px = camX + (((i * 271 + state.time * (22 + (i % 5) * 6)) % (w + 120)) - 60);
    const py = camY + ((i * 167 + Math.sin(state.time * 0.9 + i * 1.9) * 34 + 2400) % (h + 80)) - 40;
    ctx.save();
    ctx.globalAlpha = 0.25 + 0.4 * Math.abs(Math.sin(state.time * 1.4 + i * 2.2));
    ctx.beginPath(); ctx.arc(px, py, 2.1, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // objective marker: a bouncing golden diamond over the goal
  const target = state.objectiveTarget;
  if (target && onScreen(target.x, target.y, 80)) {
    const bobY = target.y - 118 + Math.sin(state.time * 3.4) * 8;
    glowDot(ctx, target.x, bobY, 54, 'rgba(246,196,69,0.95)', 0.6);
    ctx.fillStyle = '#f6c445';
    ctx.strokeStyle = '#8a5a14';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(target.x, bobY - 20);
    ctx.lineTo(target.x + 14, bobY);
    ctx.lineTo(target.x, bobY + 20);
    ctx.lineTo(target.x - 14, bobY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff7dd';
    ctx.beginPath(); ctx.arc(target.x, bobY, 4.5, 0, Math.PI * 2); ctx.fill();
  }

  // birds and their shadows
  for (const b of state.birds) {
    if (!onScreen(b.x, b.y, 120)) continue;
    const flap = Math.sin(state.time * 9 + b.phase) * 7;
    ctx.fillStyle = 'rgba(24,44,30,0.18)';
    ctx.beginPath(); ctx.ellipse(b.x + 26, b.y + 64, 15, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = b.gull ? '#fdf6dd' : '#3a4a52';
    ctx.lineWidth = 3.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(b.x - 15, b.y - flap);
    ctx.quadraticCurveTo(b.x - 5, b.y + 3, b.x, b.y);
    ctx.quadraticCurveTo(b.x + 5, b.y + 3, b.x + 15, b.y - flap);
    ctx.stroke();
  }

  // fireflies when the light goes amber
  if (state.glow > 0.3) {
    ctx.fillStyle = '#ffe9a8';
    for (let i = 0; i < 46; i++) {
      const fx = camX + ((i * 373 + Math.sin(state.time * 0.6 + i * 2.1) * 90 + 4000) % (w + 160)) - 80;
      const fy = camY + ((i * 211 + Math.cos(state.time * 0.5 + i * 1.7) * 70 + 3000) % (h + 120)) - 60;
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(state.time * 1.8 + i * 2.7));
      ctx.save();
      ctx.globalAlpha = tw * state.glow;
      ctx.beginPath(); ctx.arc(fx, fy, 2.6, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }

  ctx.restore();

  // landmark name plates, in screen space so they never clip oddly
  for (const lm of LANDMARKS) {
    const sx = lm.x - camX;
    const sy = lm.y - camY;
    if (sx < -140 || sx > w + 140 || sy < -60 || sy > h + 60) continue;
    const lift = lm.kind === 'lighthouse' ? 268 : lm.kind === 'castle' ? 300 : lm.kind === 'windmill' ? 238 : 150;
    label(ctx, sx, sy - lift, lm.name, lm.icon);
  }

  // golden-hour wash and vignette
  ctx.fillStyle = state.tint;
  ctx.fillRect(0, 0, w, h);
  const vignette = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.42, w / 2, h / 2, Math.max(w, h) * 0.78);
  vignette.addColorStop(0, 'rgba(20,26,18,0)');
  vignette.addColorStop(1, 'rgba(20,26,18,0.34)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, w, h);
}
