// world.js — the Vale itself: geography, roads, landmarks and every
// fixed thing the other modules need to agree on. No drawing happens
// here; render.js paints what this file describes.

export const WORLD_W = 3400;
export const WORLD_H = 2400;

// A tiny deterministic generator so the Vale grows the same forest,
// the same flower meadows and the same rocks on every visit.
export function makeRng(seed) {
  let s = seed >>> 0;
  return function next() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

// The river Sarn runs from the northern peaks, under the old stone
// bridge, and bends east into Mirror Lake.
export const RIVER = [
  [1690, -60], [1610, 330], [1660, 720], [1830, 1040],
  [1790, 1300], [1900, 1620], [2210, 1900], [2520, 1980],
];
export const RIVER_HALF = 78;

export const LAKE = { x: 2640, y: 1920, rx: 470, ry: 310 };
export const SEA_Y = 2190; // the southern shore; water below this line
export const BRIDGE = { x: 1790, y: 1300, angle: -0.06 };
export const DOCK = { x: 1450, y: 2140, w: 70, h: 190 };

// Every named place a traveller can discover, in the order the road
// first reaches them. `kind` tells render.js which building to raise.
export const LANDMARKS = [
  { id: 'village',    name: 'Ember Village',  kind: 'village',    x: 950,  y: 1330, icon: '⌂' },
  { id: 'windmill',   name: 'Windmill Hill',  kind: 'windmill',   x: 600,  y: 610,  icon: '✦' },
  { id: 'castle',     name: 'Castle Ruins',   kind: 'castle',     x: 1180, y: 470,  icon: '♜' },
  { id: 'bridge',     name: 'Sarn Bridge',    kind: 'bridge',     x: 1790, y: 1300, icon: '≋' },
  { id: 'shrine',     name: 'Ember Shrine',   kind: 'shrine',     x: 2780, y: 620,  icon: '⛩' },
  { id: 'harbor',     name: 'Gull Harbor',    kind: 'harbor',     x: 1450, y: 2050, icon: '⚓' },
  { id: 'lighthouse', name: 'Mirror Light',   kind: 'lighthouse', x: 3120, y: 1540, icon: '☀' },
];

export function landmark(id) {
  return LANDMARKS.find((l) => l.id === id);
}

// The cart roads. Each is a polyline the renderer smooths into a
// sandy track; together they stitch every landmark into one route
// a player can follow on foot or by horse-cart.
export const ROADS = [
  // village up to the windmill
  [[950, 1330], [830, 1080], [700, 860], [600, 650]],
  // village east to the bridge, then on to the lighthouse shore
  [[950, 1330], [1230, 1300], [1520, 1310], [1790, 1300], [2100, 1330], [2440, 1400], [2820, 1470], [3080, 1520]],
  // bridge north-east through the pinewood to the shrine
  [[1790, 1300], [1960, 1020], [2240, 820], [2520, 700], [2740, 640]],
  // village north to the castle ruins
  [[950, 1330], [1010, 1020], [1100, 720], [1170, 520]],
  // castle east along the foothills to the shrine road
  [[1180, 470], [1560, 520], [1980, 600], [2380, 660], [2740, 640]],
  // village south to the harbor
  [[950, 1330], [1080, 1600], [1280, 1860], [1430, 2030]],
  // harbor east along the shore toward the lake
  [[1450, 2050], [1850, 2110], [2240, 2130]],
];

// Sampled points along every road, used for "am I on the road?"
// speed bonuses and for keeping trees off the track.
export const ROAD_POINTS = [];
for (const road of ROADS) {
  for (let i = 0; i < road.length - 1; i++) {
    const [ax, ay] = road[i];
    const [bx, by] = road[i + 1];
    const steps = Math.max(2, Math.round(dist(ax, ay, bx, by) / 40));
    for (let s = 0; s < steps; s++) {
      ROAD_POINTS.push([lerp(ax, bx, s / steps), lerp(ay, by, s / steps)]);
    }
  }
}

export function distToRoad(x, y) {
  let best = Infinity;
  for (const [px, py] of ROAD_POINTS) {
    const d = (px - x) * (px - x) + (py - y) * (py - y);
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}

function distToSegment(x, y, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy || 1;
  const t = clamp(((x - ax) * dx + (y - ay) * dy) / len2, 0, 1);
  return dist(x, y, ax + dx * t, ay + dy * t);
}

export function distToRiver(x, y) {
  let best = Infinity;
  for (let i = 0; i < RIVER.length - 1; i++) {
    best = Math.min(best, distToSegment(x, y, RIVER[i][0], RIVER[i][1], RIVER[i + 1][0], RIVER[i + 1][1]));
  }
  return best;
}

export function inLake(x, y, pad = 0) {
  const nx = (x - LAKE.x) / (LAKE.rx + pad);
  const ny = (y - LAKE.y) / (LAKE.ry + pad);
  return nx * nx + ny * ny < 1;
}

// Solid houses of Ember Village: [x, y, width, height, roof colour].
export const HOUSES = [
  [790, 1180, 128, 96, '#b5533c'],
  [1010, 1150, 140, 104, '#8a5a3b'],
  [760, 1420, 120, 92, '#7d6a9e'],
  [1080, 1440, 132, 98, '#b5533c'],
  [900, 1080, 112, 88, '#4f7d6a'],
  [1160, 1240, 118, 90, '#c98a3d'],
  [700, 1280, 104, 84, '#4f7d6a'],
];

// Circles nothing may walk through: houses, towers, shrine pillars.
export const BLOCKERS = [
  ...HOUSES.map(([x, y, w, h]) => ({ x, y: y + 6, r: Math.max(w, h) * 0.42 })),
  { x: 600, y: 610, r: 62 },    // windmill tower
  { x: 3120, y: 1540, r: 56 },  // lighthouse
  { x: 2780, y: 600, r: 46 },   // shrine crystal dais
  { x: 1180, y: 450, r: 92 },   // castle keep
  { x: 1030, y: 470, r: 54 },   // castle west tower
  { x: 1330, y: 480, r: 54 },   // castle east tower
];

// Can a traveller stand here? Water, the high peaks and buildings
// say no; the bridge deck and the harbor dock say yes.
export function walkable(x, y) {
  if (x < 36 || y < 36 || x > WORLD_W - 36 || y > WORLD_H - 30) return false;
  const onBridge = Math.abs(x - BRIDGE.x) < 150 && Math.abs(y - BRIDGE.y) < 52;
  const onDock = Math.abs(x - DOCK.x) < DOCK.w / 2 && y > DOCK.y - 40 && y < DOCK.y + DOCK.h;
  if (!onBridge && distToRiver(x, y) < RIVER_HALF) return false;
  if (inLake(x, y, -6)) return false;
  if (y > SEA_Y && !onDock) return false;
  if (y < 300 && !(x > 940 && x < 1440 && y > 210)) return false; // the peaks
  for (const b of BLOCKERS) {
    if (dist(x, y, b.x, b.y) < b.r) return false;
  }
  return true;
}

// What the ground feels like underfoot, for speed and footstep dust.
export function groundAt(x, y) {
  if (distToRoad(x, y) < 46) return 'road';
  if (y > SEA_Y - 90 || inLake(x, y, 60)) return 'sand';
  if (x > 2250 && y < 1050) return 'forest';
  if (y < 560) return 'rock';
  return 'grass';
}

// ---- scattered nature -------------------------------------------------
// Trees, rocks and flower drifts, placed once with the seeded rng and
// kept clear of roads, water and doorsteps.
function scatterNature() {
  const rng = makeRng(20261224);
  const trees = [];
  const rocks = [];
  const flowers = [];
  let guard = 0;
  while (trees.length < 430 && guard++ < 9000) {
    const x = 60 + rng() * (WORLD_W - 120);
    const y = 120 + rng() * (WORLD_H - 320);
    const inPinewood = x > 2150 && y < 1100;
    const nearVillage = dist(x, y, 950, 1330) < 330;
    const density = inPinewood ? 0.96 : nearVillage ? 0.12 : 0.42;
    if (rng() > density) continue;
    if (!walkable(x, y) || distToRoad(x, y) < 74) continue;
    if (LANDMARKS.some((l) => dist(x, y, l.x, l.y) < 150)) continue;
    if (trees.some((t) => dist(x, y, t.x, t.y) < 46)) continue;
    trees.push({
      x, y,
      pine: inPinewood || y < 640,
      s: 0.8 + rng() * 0.55,
      hue: rng(),
      sway: rng() * Math.PI * 2,
    });
  }
  guard = 0;
  while (rocks.length < 110 && guard++ < 3000) {
    const x = 60 + rng() * (WORLD_W - 120);
    const y = 90 + rng() * (WORLD_H - 240);
    if (y > 700 && rng() > 0.35) continue;
    if (distToRoad(x, y) < 60 || distToRiver(x, y) < RIVER_HALF + 16) continue;
    if (inLake(x, y, 10)) continue;
    rocks.push({ x, y, s: 0.6 + rng() * 1.1, rot: rng() * Math.PI });
  }
  guard = 0;
  while (flowers.length < 260 && guard++ < 4000) {
    const x = 80 + rng() * (WORLD_W - 160);
    const y = 420 + rng() * (WORLD_H - 720);
    if (!walkable(x, y) || distToRoad(x, y) < 52) continue;
    flowers.push({ x, y, c: Math.floor(rng() * 4), n: 5 + Math.floor(rng() * 8) });
  }
  return { trees, rocks, flowers };
}

export const NATURE = scatterNature();

// Ember shards: five lost coals of the shrine fire, each glinting
// beside a different stretch of road so the hunt tours the Vale.
export const SHARD_SPOTS = [
  { x: 688, y: 782, near: 'Windmill Hill' },
  { x: 1108, y: 662, near: 'Castle Ruins' },
  { x: 1638, y: 1212, near: 'Sarn Bridge' },
  { x: 2318, y: 758, near: 'the pinewood road' },
  { x: 1332, y: 1936, near: 'Gull Harbor' },
];

// The three braziers of the Ember Shrine.
export const BRAZIERS = [
  { x: 2668, y: 700 },
  { x: 2780, y: 748 },
  { x: 2892, y: 700 },
];

// Signposts that name the way at each fork.
export const SIGNPOSTS = [
  { x: 1010, y: 1262, text: 'West: Windmill Hill · East: Sarn Bridge · South: Gull Harbor' },
  { x: 1862, y: 1218, text: 'North-east: Ember Shrine · East shore: Mirror Light' },
  { x: 1150, y: 580, text: 'Castle Ruins. Mind the crows; they mind you.' },
  { x: 2620, y: 690, text: 'Ember Shrine. Light what the wind put out.' },
  { x: 1408, y: 1978, text: 'Gull Harbor. Boats leave when the gulls say so.' },
];

// Lantern-moths: twelve teal wisps that drift over the Vale's quiet
// corners. Optional, off the quest road, and worth hunting at dusk —
// each one caught joins your lantern and brightens its glow.
export const WISP_SPOTS = [
  { x: 520, y: 940 },   // west meadow
  { x: 1330, y: 880 },  // below the castle road
  { x: 1050, y: 1720 }, // south fields
  { x: 1760, y: 1080 }, // river bend
  { x: 2050, y: 1240 }, // east road verge
  { x: 2440, y: 980 },  // pinewood edge
  { x: 2980, y: 860 },  // behind the shrine
  { x: 2880, y: 1340 }, // lighthouse shore road
  { x: 2380, y: 1780 }, // lake north shore
  { x: 1830, y: 1980 }, // shore road
  { x: 760, y: 2060 },  // south-west shore
  { x: 420, y: 1560 },  // sheep pasture
];

// Rune stones: six standing stones that remember the Vale's history.
// Read one with E for a line of lore and a score bonus; the Almanac
// counter in the HUD tracks how many you have found.
export const RUNE_STONES = [
  { x: 1086, y: 1466, name: 'Stone of Roads', lore: '“Every road in the Vale was once a promise somebody kept.”' },
  { x: 712, y: 520, name: 'Stone of Wind', lore: '“The miller’s grandfather swore the sails turn faster for honest folk.”' },
  { x: 1296, y: 612, name: 'Stone of Crows', lore: '“The castle fell, but the crows stayed. They are the true garrison.”' },
  { x: 1906, y: 1412, name: 'Stone of the Crossing', lore: '“Pay the bridge a kind word. It has carried heavier things than you.”' },
  { x: 2664, y: 560, name: 'Stone of Embers', lore: '“A shrine fire is not lit once. It is lit every time someone returns.”' },
  { x: 1564, y: 1968, name: 'Stone of Gulls', lore: '“Gull Harbor rule one: the gulls were here first. Rule two: see rule one.”' },
];

// Where the horse-cart waits, hitched by the village stable.
export const CART_HOME = { x: 1218, y: 1508, angle: -0.5 };
export const PLAYER_HOME = { x: 950, y: 1406 };
