// main.js — Emberfall Vale's conductor. It owns the game state, runs
// the frame loop, follows the traveller with a soft camera, watches
// for conversations, pickups and discoveries, and stages the four
// screenshot scenes (?shot=cover|map|quest|vehicle) deterministically.

import { WORLD_W, WORLD_H, LANDMARKS, SHARD_SPOTS, BRAZIERS, SIGNPOSTS, HOUSES, WISP_SPOTS, RUNE_STONES, dist, clamp, lerp } from './world.js';
import { drawWorld, buildTerrain } from './render.js';
import { drawHud, drawBigMap, drawTitle, drawHelp, drawWin } from './hud.js';
import { NPCS, objective, QUEST_LINES, DISCOVERY_SCORE, SHARD_SCORE, BRAZIER_SCORE, WISP_SCORE, RUNE_SCORE } from './quests.js';
import {
  createPlayer, createCart, createVillagers, createAnimals, createBirds,
  updatePlayer, updateCart, updateVillagers, updateAnimals,
  updateParticles, burst, spawnParticle,
} from './player.js';
import { attachInput, moveVector, sprintHeld, wasPressed, endFrame, input } from './input.js';
import { initAudio, toggleMute, sfx, updateAmbience } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
attachInput(canvas);

let viewW = 1280;
let viewH = 720;
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  viewW = window.innerWidth;
  viewH = window.innerHeight;
  canvas.width = Math.round(viewW * dpr);
  canvas.height = Math.round(viewH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

function freshState() {
  return {
    mode: 'title', // title | play | map | help | win
    time: 0,
    elapsed: 0,
    timeOfDay: 0.6, // late golden afternoon
    glow: 0.25,
    tint: 'rgba(255,170,80,0.07)',
    player: createPlayer(),
    cart: createCart(),
    mounted: false,
    npcs: createVillagers(NPCS),
    animals: createAnimals(),
    birds: createBirds(),
    particles: [],
    shards: SHARD_SPOTS.map((s) => ({ x: s.x, y: s.y, taken: false })),
    shardsHeld: 0,
    wisps: WISP_SPOTS.map((s, i) => ({ x: s.x, y: s.y, homeX: s.x, homeY: s.y, phase: i * 1.93, taken: false })),
    wispsCaught: 0,
    runesRead: new Set(),
    braziersLit: [false, false, false],
    questStep: 0,
    objective: null,
    objectiveTarget: null,
    discovered: new Set(['village']),
    score: 0,
    sheepPetted: 0,
    waypoint: null,
    prompt: null,
    toast: null,
    windmillBoost: 0,
    bellSwing: 0,
    camX: 0,
    camY: 0,
    smokeTimer: 0,
    leafTimer: 0,
    won: false,
  };
}

let state = freshState();
buildTerrain(); // bake the ground before the first frame

function toast(text, seconds = 4.2) {
  state.toast = { text, since: state.time, until: state.time + seconds };
}

function refreshObjective() {
  state.objective = state.won ? null : objective(state);
  state.objectiveTarget = state.objective ? state.objective.target : null;
}

function advanceQuest() {
  const finished = state.objective ? state.objective.quest.id : null;
  state.questStep += 1;
  state.score += 300;
  refreshObjective();
  if (finished && QUEST_LINES[finished]) toast(QUEST_LINES[finished], 5.5);
  if (state.questStep >= 5) {
    state.won = true;
    state.mode = 'win';
    state.score += Math.max(0, 900 - Math.floor(state.elapsed));
    sfx.win();
    for (let i = 0; i < 5; i++) {
      burst(state, state.player.x + (Math.random() - 0.5) * 320, state.player.y - 160 - Math.random() * 120, {
        n: 34, kind: 'confetti', speed: 190, size: 9, life: 1.9,
        color: ['#f6c445', '#e8763a', '#ef8fb5', '#7fb069', '#6fc7bd'][i],
      });
    }
  } else {
    sfx.questDone();
  }
}

// ---------------------------------------------------------- interactions
// Whatever the traveller is standing next to, in priority order.
function nearestInteraction() {
  const p = state.player;
  const near = (x, y, r) => dist(p.x, p.y, x, y) < r;
  if (state.mounted) return { kind: 'dismount', label: 'Hop down from the cart' };
  if (near(state.cart.x, state.cart.y, 108)) {
    return { kind: 'mount', label: 'Ride the horse-cart — fast on roads!' };
  }
  for (const npc of state.npcs) {
    if (!near(npc.x, npc.y, 86)) continue;
    if (npc.id === 'elder' && (state.questStep === 0 || state.questStep === 4)) {
      return { kind: 'elder', npc, label: `Talk to ${npc.name}` };
    }
    if (npc.id === 'keeper' && state.questStep === 2) {
      return { kind: 'keeper', npc, label: `Give the shards to ${npc.name}` };
    }
    return { kind: 'chat', npc, label: `Chat with ${npc.name}` };
  }
  for (let i = 0; i < BRAZIERS.length; i++) {
    const b = BRAZIERS[i];
    if (!state.braziersLit[i] && near(b.x, b.y, 92)) {
      return { kind: 'brazier', index: i, label: 'Light the brazier with an ember shard' };
    }
  }
  for (const sign of SIGNPOSTS) {
    if (near(sign.x, sign.y, 78)) return { kind: 'sign', sign, label: 'Read the signpost' };
  }
  for (let i = 0; i < RUNE_STONES.length; i++) {
    const stone = RUNE_STONES[i];
    if (near(stone.x, stone.y, 84)) {
      return { kind: 'rune', index: i, stone, label: state.runesRead.has(i) ? `Re-read the ${stone.name}` : `Read the ${stone.name}` };
    }
  }
  if (near(1298, 1986, 92)) return { kind: 'bell', label: 'Ring the harbor bell' };
  if (near(600, 676, 110)) return { kind: 'windmill', label: 'Give the sails a push' };
  for (const a of state.animals) {
    if (a.kind === 'sheep' && near(a.x, a.y, 76)) return { kind: 'sheep', animal: a, label: 'Pet the sheep' };
  }
  return null;
}

function doInteraction(action) {
  if (!action) return;
  const p = state.player;
  switch (action.kind) {
    case 'mount':
      state.mounted = true;
      sfx.mount();
      toast('🐴 Away we go! Roads are fastest — E to hop down.', 3.6);
      break;
    case 'dismount':
      state.mounted = false;
      state.cart.speed = 0;
      p.x = state.cart.x - Math.cos(state.cart.angle) * 54;
      p.y = state.cart.y - Math.sin(state.cart.angle) * 54 + 30;
      sfx.mount();
      break;
    case 'elder':
      action.npc.bubbleText = state.questStep === 0
        ? 'Five shards, child. The roads will show you.'
        : 'The glow! You really did it!';
      action.npc.bubbleUntil = state.time + 4.5;
      sfx.talk();
      advanceQuest();
      break;
    case 'keeper':
      action.npc.bubbleText = 'True embers, still warm. North to the shrine!';
      action.npc.bubbleUntil = state.time + 4.5;
      sfx.talk();
      advanceQuest();
      break;
    case 'chat': {
      const npc = action.npc;
      npc.bubbleText = npc.lines[Math.floor(Math.random() * npc.lines.length)];
      npc.bubbleUntil = state.time + 4.2;
      npc.face = p.x >= npc.x ? 1 : -1;
      sfx.talk();
      break;
    }
    case 'brazier': {
      if (state.questStep !== 3) {
        toast('Cold stone and old ash. It needs a true ember — and Keeper Bram’s blessing.', 4);
        break;
      }
      const b = BRAZIERS[action.index];
      state.braziersLit[action.index] = true;
      state.score += BRAZIER_SCORE;
      sfx.ignite();
      burst(state, b.x, b.y - 30, { n: 30, color: '#ffb347', speed: 170, size: 5, life: 1 });
      const lit = state.braziersLit.filter(Boolean).length;
      if (lit === 3) advanceQuest();
      else {
        toast(`🔥 Brazier lit — ${lit} of 3. The crystal brightens…`, 3.6);
        refreshObjective();
      }
      break;
    }
    case 'sign':
      toast(`🪧 ${action.sign.text}`, 4.6);
      sfx.uiClick();
      break;
    case 'rune': {
      const first = !state.runesRead.has(action.index);
      if (first) {
        state.runesRead.add(action.index);
        state.score += RUNE_SCORE;
        sfx.discover();
        burst(state, action.stone.x, action.stone.y - 56, { n: 20, color: '#6fc7bd', speed: 120, size: 4, life: 0.9 });
      } else sfx.uiClick();
      toast(`🗿 ${action.stone.name}: ${action.stone.lore}${first ? `  (+${RUNE_SCORE} · ${state.runesRead.size}/${RUNE_STONES.length})` : ''}`, 5.6);
      break;
    }
    case 'bell':
      state.bellSwing = 3;
      sfx.bell();
      toast('🔔 The bell rolls over Gull Harbor. Every gull approves.', 3.6);
      break;
    case 'windmill':
      state.windmillBoost = 1;
      sfx.uiClick();
      toast('💨 The sails catch the hill wind and spin up!', 3.4);
      break;
    case 'sheep': {
      const a = action.animal;
      sfx.pickup(2);
      burst(state, a.x, a.y - 34, { n: 7, kind: 'heart', color: '#ef8fb5', speed: 46, size: 11, life: 1.2 });
      if (!a.petted) {
        a.petted = true;
        state.sheepPetted += 1;
        state.score += 40;
        toast('🐑 A very good sheep. +40', 2.6);
      }
      break;
    }
    default:
      break;
  }
}

// Shards gather themselves when you brush past — on foot or by cart.
function checkShardPickups() {
  const p = state.player;
  state.shards.forEach((shard, i) => {
    if (shard.taken) return;
    if (dist(p.x, p.y, shard.x, shard.y) > (state.mounted ? 74 : 52)) return;
    if (state.questStep < 1) {
      if (!shard.warned) {
        shard.warned = true;
        toast('An ember shard! Elder Mira in the village should hear of this first.', 4);
      }
      return;
    }
    shard.taken = true;
    state.shardsHeld += 1;
    state.score += SHARD_SCORE;
    sfx.pickup(state.shardsHeld);
    burst(state, shard.x, shard.y - 30, { n: 26, color: '#ffb347', speed: 180, size: 5, life: 0.95 });
    if (state.questStep === 1 && state.shardsHeld >= 5) advanceQuest();
    else {
      toast(`◆ Ember shard gathered — ${state.shardsHeld} of 5  (+${SHARD_SCORE})`, 3.4);
      refreshObjective();
    }
    void i;
  });
}

// Lantern-moths drift in slow circles over their home corner and
// shy a little from a fast approach; brush past to catch one.
function updateWisps(dt) {
  const p = state.player;
  for (const wisp of state.wisps) {
    if (wisp.taken) continue;
    wisp.phase += dt * 0.9;
    let tx = wisp.homeX + Math.cos(wisp.phase) * 64;
    let ty = wisp.homeY + Math.sin(wisp.phase * 1.3) * 42;
    const d = dist(p.x, p.y, wisp.x, wisp.y);
    if (d < 120 && d > 1) { // drift away, but never far
      tx += ((wisp.x - p.x) / d) * 46;
      ty += ((wisp.y - p.y) / d) * 30;
    }
    wisp.x = lerp(wisp.x, tx, Math.min(1, dt * 2.2));
    wisp.y = lerp(wisp.y, ty, Math.min(1, dt * 2.2));
    if (d < (state.mounted ? 66 : 52)) {
      wisp.taken = true;
      state.wispsCaught += 1;
      state.score += WISP_SCORE;
      sfx.pickup(2 + (state.wispsCaught % 4));
      burst(state, wisp.x, wisp.y - 26, { n: 22, color: '#6fc7bd', speed: 140, size: 4.5, life: 0.9 });
      toast(state.wispsCaught >= WISP_SPOTS.length
        ? '🦋 Every lantern-moth in the Vale rides with you now. Your lantern is a small sun!'
        : `🦋 Lantern-moth caught — ${state.wispsCaught} of ${WISP_SPOTS.length}  (+${WISP_SCORE})`, 3.4);
    }
  }
}

function checkDiscoveries() {
  const p = state.player;
  for (const lm of LANDMARKS) {
    if (state.discovered.has(lm.id)) continue;
    const radius = lm.id === 'castle' ? 330 : 270;
    if (dist(p.x, p.y, lm.x, lm.y) < radius) {
      state.discovered.add(lm.id);
      state.score += DISCOVERY_SCORE;
      sfx.discover();
      toast(`✦ Discovered ${lm.name}!  (+${DISCOVERY_SCORE})`, 3.8);
    }
  }
}

// ---------------------------------------------------------- day and light
// A slow cycle: bright morning, golden afternoon, amber dusk with
// fireflies and lit windows, then a soft blue evening that never
// gets too dark to travel by.
function updateLight(dt) {
  if (!state.freezeLight) state.timeOfDay = (state.timeOfDay + dt / 300) % 1;
  const t = state.timeOfDay;
  const stops = [
    [0.0, 0.55, 'rgba(70,90,140,0.20)'],
    [0.18, 0.08, 'rgba(255,214,150,0.05)'],
    [0.45, 0.0, 'rgba(255,230,180,0.03)'],
    [0.62, 0.28, 'rgba(255,166,77,0.10)'],
    [0.78, 0.85, 'rgba(214,110,64,0.16)'],
    [0.92, 1.0, 'rgba(52,64,110,0.26)'],
    [1.0, 0.55, 'rgba(70,90,140,0.20)'],
  ];
  for (let i = 0; i < stops.length - 1; i++) {
    const [t0, g0, tint0] = stops[i];
    const [t1, g1, tint1] = stops[i + 1];
    if (t >= t0 && t <= t1) {
      const f = (t - t0) / (t1 - t0);
      state.glow = lerp(g0, g1, f);
      state.tint = mixRgba(tint0, tint1, f);
      break;
    }
  }
}

function mixRgba(a, b, f) {
  const pa = a.match(/[\d.]+/g).map(Number);
  const pb = b.match(/[\d.]+/g).map(Number);
  const c = pa.map((v, i) => lerp(v, pb[i], f));
  return `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${c[3].toFixed(3)})`;
}

// ---------------------------------------------------------- ambient life
function updateAmbient(dt) {
  state.windmillBoost = Math.max(0, state.windmillBoost - dt * 0.14);
  state.bellSwing = Math.max(0, state.bellSwing - dt);
  state.smokeTimer -= dt;
  if (state.smokeTimer <= 0) {
    state.smokeTimer = 0.34;
    const [hx, hy, hw, hh] = HOUSES[Math.floor(Math.random() * HOUSES.length)];
    spawnParticle(state, {
      x: hx + hw * 0.24 + 9, y: hy - hh / 2 - 88,
      vx: 12 + Math.random() * 10, vy: -34 - Math.random() * 16,
      maxLife: 2.6, size: 8, color: 'rgba(240,238,232,0.4)', kind: 'smoke',
    });
  }
  state.leafTimer -= dt;
  const p = state.player;
  if (state.leafTimer <= 0 && p.x > 2150 && p.y < 1150) {
    state.leafTimer = 0.22;
    spawnParticle(state, {
      x: p.x + (Math.random() - 0.5) * 900, y: p.y - 320 + Math.random() * 160,
      vx: 26 + Math.random() * 30, vy: 42 + Math.random() * 30,
      maxLife: 3.2, size: 6, color: Math.random() > 0.5 ? '#79b96a' : '#d9b45c', kind: 'leaf',
    });
  }
  if (state.waypoint && dist(p.x, p.y, state.waypoint.x, state.waypoint.y) < 46) {
    state.waypoint = null;
    sfx.uiClick();
    toast('⚑ Waypoint reached.', 2.2);
  }
}

// ---------------------------------------------------------- screenshot staging
// ?shot=cover|map|quest|vehicle places the traveller, camera, quest
// and light in a composed scene so each capture shows the open world
// at its most complete. Normal play never takes this path.
function stageShot(name) {
  state.freezeLight = true;
  state.staged = name;
  state.mode = 'play';
  const p = state.player;
  if (name === 'cover') {
    // Golden-hour hero shot: traveller in the foreground with lantern
    // lit, horse-cart waiting on the east road, plaza and well behind,
    // a lantern-moth drifting in frame.
    state.timeOfDay = 0.78;
    state.questStep = 1;
    state.shardsHeld = 2;
    state.shards[0].taken = true;
    state.shards[1].taken = true;
    state.wispsCaught = 3;
    state.wisps[0].taken = true;
    state.wisps[1].taken = true;
    state.wisps[4].taken = true;
    state.wisps[2].x = 1018; state.wisps[2].y = 1664;
    state.wisps[2].homeX = 1018; state.wisps[2].homeY = 1664;
    state.runesRead = new Set([0, 1]);
    state.score = 980;
    state.elapsed = 214;
    state.discovered = new Set(['village', 'windmill', 'castle']);
    p.x = 902; p.y = 1524; p.face = 1; p.angle = 0.12; p.moving = true; p.walkPhase = 2.1;
    state.cart.x = 1132; state.cart.y = 1572; state.cart.angle = 0.86; state.cart.speed = 0;
    state.waypoint = { x: 1520, y: 1312 };
    toast('✦ Ember Village at dusk — the east road leads to Sarn Bridge', 60);
  } else if (name === 'map') {
    state.timeOfDay = 0.58;
    state.questStep = 2;
    state.shardsHeld = 5;
    state.shards.forEach((s) => { s.taken = true; });
    state.wispsCaught = 5;
    state.runesRead = new Set([0, 1, 3]);
    state.score = 1930;
    state.elapsed = 486;
    state.discovered = new Set(['village', 'windmill', 'castle', 'bridge', 'harbor']);
    p.x = 1790; p.y = 1300; p.face = 1; p.angle = 0;
    state.cart.x = 1718; state.cart.y = 1336; state.cart.angle = 0.04;
    state.waypoint = { x: 3064, y: 1612 };
    state.mode = 'map';
  } else if (name === 'quest') {
    state.timeOfDay = 0.8;
    state.questStep = 3;
    state.shardsHeld = 5;
    state.shards.forEach((s) => { s.taken = true; });
    state.braziersLit = [true, true, false];
    state.wispsCaught = 7;
    state.runesRead = new Set([0, 1, 2, 3, 4]);
    state.score = 2650;
    state.elapsed = 742;
    state.discovered = new Set(['village', 'windmill', 'castle', 'bridge', 'harbor', 'lighthouse', 'shrine']);
    p.x = 2852; p.y = 742; p.face = 1; p.angle = -0.4;
    state.cart.x = 2620; state.cart.y = 820; state.cart.angle = -0.7;
    toast('🔥 Two braziers lit — one to go, and the shrine wakes!', 60);
  } else if (name === 'vehicle') {
    state.timeOfDay = 0.66;
    state.questStep = 2;
    state.shardsHeld = 5;
    state.shards.forEach((s) => { s.taken = true; });
    state.wispsCaught = 5;
    state.runesRead = new Set([0, 1, 3]);
    state.score = 1980;
    state.elapsed = 512;
    state.discovered = new Set(['village', 'windmill', 'castle', 'bridge', 'harbor']);
    state.mounted = true;
    state.cart.x = 2280; state.cart.y = 1372; state.cart.angle = 0.16; state.cart.speed = 392;
    p.x = state.cart.x; p.y = state.cart.y; p.face = 1; p.angle = 0.16;
    state.waypoint = { x: 3064, y: 1612 };
    for (let i = 0; i < 22; i++) {
      spawnParticle(state, {
        x: state.cart.x - 60 - Math.random() * 170, y: state.cart.y + 16 + (Math.random() - 0.5) * 44,
        vx: -70, vy: -16, maxLife: 1.1, size: 10,
        color: 'rgba(226,204,164,0.5)', kind: 'puff',
      });
    }
    toast('🐴 Riding the shore road to Mirror Light — shards aboard!', 60);
  } else {
    return false;
  }
  refreshObjective();
  updateLight(0);
  snapCamera();
  return true;
}

function snapCamera() {
  state.camX = clamp(state.player.x - viewW / 2, 0, Math.max(0, WORLD_W - viewW));
  state.camY = clamp(state.player.y - viewH / 2, 0, Math.max(0, WORLD_H - viewH));
}

// ---------------------------------------------------------- the loop
function startGame() {
  initAudio();
  state.mode = 'play';
  sfx.questDone();
  toast('✦ Speak with Elder Mira by the village well — follow the golden marker!', 5);
  refreshObjective();
}

function handleKeys() {
  if (wasPressed('KeyN')) {
    initAudio();
    toast(toggleMute() ? '🔇 Sound off' : '🔊 Sound on', 2);
  }
  if (state.mode === 'title') {
    if (wasPressed('Enter') || wasPressed('Space') || input.clicked) startGame();
    return;
  }
  if (state.mode === 'win') {
    if (wasPressed('Enter')) {
      state.mode = 'play';
      toast('🌿 The Vale is yours to wander. Every road still leads somewhere.', 4.5);
    }
    if (wasPressed('KeyR')) {
      state = freshState();
      refreshObjective();
      snapCamera();
    }
    return;
  }
  if (wasPressed('KeyM')) {
    state.mode = state.mode === 'map' ? 'play' : 'map';
    sfx.uiClick();
  }
  if (wasPressed('KeyH') || wasPressed('KeyP')) {
    state.mode = state.mode === 'help' ? 'play' : 'help';
    sfx.uiClick();
  }
  if (wasPressed('Escape')) {
    if (state.mode === 'map' || state.mode === 'help') state.mode = 'play';
    else if (state.mode === 'play') state.mode = 'help';
  }
  if (state.mode !== 'play') return;
  if (wasPressed('KeyF') && !state.mounted) {
    initAudio();
    const p = state.player;
    if (p.dashCooldown <= 0 && p.stamina > 0.18) {
      p.dashTimer = 0.34;
      p.dashCooldown = 1.15;
      p.stamina = clamp(p.stamina - 0.16, 0, 1);
      sfx.pickup(5);
      burst(state, p.x, p.y - 24, { n: 14, color: '#ffb347', speed: 150, size: 4, life: 0.5 });
    }
  }
  if (wasPressed('KeyE') || wasPressed('Space')) {
    initAudio();
    doInteraction(nearestInteraction());
  }
  if (input.clicked) {
    initAudio();
    const wx = input.clicked.x + state.camX;
    const wy = input.clicked.y + state.camY;
    state.waypoint = { x: clamp(wx, 40, WORLD_W - 40), y: clamp(wy, 40, WORLD_H - 40) };
    sfx.uiClick();
    burst(state, state.waypoint.x, state.waypoint.y - 8, {
      n: 10, color: '#f6c445', speed: 80, size: 4, life: 0.6,
    });
  }
}

let lastTimestamp = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = clamp((now - lastTimestamp) / 1000, 0, 0.05);
  lastTimestamp = now;
  state.time += dt;

  handleKeys();
  updateLight(dt);
  updateAmbient(dt);
  updateVillagers(state, dt);
  updateAnimals(state, dt);
  updateParticles(state, dt);
  updateAmbience(dt, 1 - state.glow);

  if (state.mode === 'play') {
    state.elapsed += dt;
    const move = moveVector();
    if (state.mounted && state.staged === 'vehicle') state.cart.speed = 392;
    else if (state.mounted) updateCart(state, dt, move);
    else updatePlayer(state, dt, move, sprintHeld());
    checkShardPickups();
    updateWisps(dt);
    checkDiscoveries();
    const action = nearestInteraction();
    state.prompt = action ? action.label : null;
  } else {
    state.prompt = null;
  }

  // camera: a soft follow with a look-ahead in the direction of travel,
  // or a slow drift around the village behind the title
  let targetX;
  let targetY;
  if (state.mode === 'title') {
    targetX = 950 + Math.cos(state.time * 0.07) * 260 - viewW / 2;
    targetY = 1300 + Math.sin(state.time * 0.09) * 130 - viewH / 2;
  } else {
    const p = state.player;
    const look = state.mounted ? 130 : 56;
    targetX = p.x + Math.cos(p.angle) * look * p.speedNorm - viewW / 2;
    targetY = p.y + Math.sin(p.angle) * look * p.speedNorm - viewH / 2;
  }
  targetX = clamp(targetX, 0, Math.max(0, WORLD_W - viewW));
  targetY = clamp(targetY, 0, Math.max(0, WORLD_H - viewH));
  const ease = 1 - Math.pow(0.0015, dt);
  state.camX = lerp(state.camX, targetX, ease);
  state.camY = lerp(state.camY, targetY, ease);

  const view = { w: viewW, h: viewH, camX: state.camX, camY: state.camY };
  drawWorld(ctx, state, view);
  if (state.mode === 'title') {
    drawTitle(ctx, state, view);
  } else {
    drawHud(ctx, state, view);
    if (state.mode === 'map') drawBigMap(ctx, state, view);
    if (state.mode === 'help') drawHelp(ctx, state, view);
    if (state.mode === 'win') drawWin(ctx, state, view);
  }
  endFrame();
}

refreshObjective();
const shot = new URLSearchParams(window.location.search).get('shot');
if (!shot || !stageShot(shot)) {
  state.camX = clamp(950 - viewW / 2, 0, Math.max(0, WORLD_W - viewW));
  state.camY = clamp(1300 - viewH / 2, 0, Math.max(0, WORLD_H - viewH));
}
requestAnimationFrame(frame);
