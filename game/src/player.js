// player.js — everything that moves: the traveller, the horse-cart,
// the villagers, the animals and the dust they kick up. Movement has
// weight: acceleration, friction, stamina, and roads that reward
// you for travelling on them.

import { walkable, groundAt, dist, clamp, NATURE, CART_HOME, PLAYER_HOME, makeRng } from './world.js';
import { sfx } from './audio.js';

export function createPlayer() {
  return {
    x: PLAYER_HOME.x, y: PLAYER_HOME.y,
    vx: 0, vy: 0, angle: -Math.PI / 2, face: 1,
    walkPhase: 0, moving: false, speedNorm: 0,
    stamina: 1, stepTimer: 0, dashTimer: 0, dashCooldown: 0,
  };
}

export function createCart() {
  return { x: CART_HOME.x, y: CART_HOME.y, angle: CART_HOME.angle, speed: 0, wheel: 0, hoofTimer: 0 };
}

export function createVillagers(npcDefs) {
  return npcDefs.map((def, i) => ({
    ...def,
    tx: def.x, ty: def.y, timer: i * 1.7, phase: i * 2.3,
    moving: false, face: 1, bubbleUntil: 0, bubbleText: '',
  }));
}

export function createAnimals() {
  const rng = makeRng(777);
  const animals = [];
  for (let i = 0; i < 8; i++) {
    animals.push({ kind: 'sheep', x: 430 + rng() * 320, y: 1620 + rng() * 260, home: [590, 1750], tx: 0, ty: 0, timer: rng() * 4, phase: rng() * 9, face: 1 });
  }
  for (let i = 0; i < 5; i++) {
    animals.push({ kind: 'deer', x: 2380 + rng() * 620, y: 420 + rng() * 480, home: [2680, 660], tx: 0, ty: 0, timer: rng() * 4, phase: rng() * 9, face: 1 });
  }
  for (let i = 0; i < 6; i++) {
    animals.push({ kind: 'duck', x: 2520 + rng() * 260, y: 1840 + rng() * 160, home: [2640, 1920], tx: 0, ty: 0, timer: rng() * 4, phase: rng() * 9, face: 1 });
  }
  for (const a of animals) { a.tx = a.x; a.ty = a.y; }
  return animals;
}

export function createBirds() {
  const rng = makeRng(4242);
  return Array.from({ length: 11 }, (_, i) => ({
    x: rng() * 3400, y: 200 + rng() * 2000,
    vx: 55 + rng() * 45, vy: (rng() - 0.5) * 22,
    phase: i * 1.31, gull: i % 3 === 0,
  }));
}

// ---- particles ---------------------------------------------------------
export function spawnParticle(state, p) {
  if (state.particles.length > 420) state.particles.shift();
  state.particles.push({ vx: 0, vy: 0, grav: 0, life: 0, maxLife: 1, size: 4, color: '#fff', kind: 'dot', ...p });
}

export function burst(state, x, y, { n = 16, color = '#ffb347', speed = 130, size = 4, kind = 'spark', life = 0.8 } = {}) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.35 + Math.random() * 0.85);
    spawnParticle(state, {
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40,
      maxLife: life * (0.6 + Math.random() * 0.7),
      size: size * (0.6 + Math.random() * 0.9), color, kind, grav: kind === 'spark' ? 190 : -30,
    });
  }
}

export function updateParticles(state, dt) {
  for (const p of state.particles) {
    p.life += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += p.grav * dt;
    p.vx *= 1 - dt * 1.6;
  }
  state.particles = state.particles.filter((p) => p.life < p.maxLife);
}

// ---- collision -----------------------------------------------------------
function treeBlocked(x, y, r) {
  for (const t of NATURE.trees) {
    const dx = t.x - x;
    if (dx > 60 || dx < -60) continue;
    const dy = t.y - y;
    if (dy > 60 || dy < -60) continue;
    if (dx * dx + dy * dy < (r + 11 * t.s) * (r + 11 * t.s)) return true;
  }
  return false;
}

function tryMove(body, dx, dy, radius) {
  if (walkable(body.x + dx, body.y) && !treeBlocked(body.x + dx, body.y, radius)) body.x += dx;
  if (walkable(body.x, body.y + dy) && !treeBlocked(body.x, body.y + dy, radius)) body.y += dy;
}

// ---- the traveller -------------------------------------------------------
export function updatePlayer(state, dt, move, sprint) {
  const p = state.player;
  const len = Math.hypot(move.x, move.y);
  const ground = groundAt(p.x, p.y);
  const groundBonus = ground === 'road' ? 1.14 : ground === 'sand' ? 0.88 : ground === 'forest' ? 0.93 : 1;
  const wantSprint = sprint && len > 0 && p.stamina > 0.02;
  p.dashTimer = Math.max(0, p.dashTimer - dt);
  p.dashCooldown = Math.max(0, p.dashCooldown - dt);
  const dashBoost = p.dashTimer > 0 ? 1.85 : 1; // ember dash (F)
  const topSpeed = (wantSprint ? 338 : 216) * groundBonus * dashBoost;

  let tx = 0;
  let ty = 0;
  if (len > 0) {
    tx = (move.x / len) * topSpeed;
    ty = (move.y / len) * topSpeed;
    p.angle = Math.atan2(move.y, move.x);
    if (move.x !== 0) p.face = move.x > 0 ? 1 : -1;
  }
  const accel = len > 0 ? 7.5 : 9.5; // brisk start, planted stop
  p.vx += (tx - p.vx) * Math.min(1, accel * dt);
  p.vy += (ty - p.vy) * Math.min(1, accel * dt);
  tryMove(p, p.vx * dt, p.vy * dt, 13);

  const speed = Math.hypot(p.vx, p.vy);
  p.moving = speed > 24;
  p.speedNorm = clamp(speed / 338, 0, 1);
  if (p.moving) {
    p.walkPhase += dt * (6 + p.speedNorm * 7);
    p.stepTimer -= dt * (0.7 + p.speedNorm);
    if (p.stepTimer <= 0) {
      p.stepTimer = 0.34;
      sfx.step(ground === 'road');
      if (p.speedNorm > 0.55) {
        spawnParticle(state, {
          x: p.x - p.vx * 0.05, y: p.y + 14, vx: -p.vx * 0.12, vy: -14,
          maxLife: 0.55, size: 6, color: 'rgba(226,204,164,0.55)', kind: 'puff',
        });
      }
    }
  }
  if (p.dashTimer > 0 && p.moving) {
    spawnParticle(state, {
      x: p.x - p.vx * 0.04, y: p.y - 18 + Math.random() * 26,
      vx: -p.vx * 0.25, vy: -30, maxLife: 0.45, size: 5,
      color: '#ffb347', kind: 'spark',
    });
  }
  if (wantSprint && p.moving) p.stamina = clamp(p.stamina - dt * 0.24, 0, 1);
  else p.stamina = clamp(p.stamina + dt * 0.16, 0, 1);
}

// ---- the horse-cart --------------------------------------------------------
// Arcade driving: the horse turns toward where you point, gathers
// speed on roads, and labours through meadows and sand.
export function updateCart(state, dt, move) {
  const cart = state.cart;
  const len = Math.hypot(move.x, move.y);
  const ground = groundAt(cart.x, cart.y);
  const topSpeed = ground === 'road' ? 472 : ground === 'sand' ? 250 : 322;

  if (len > 0) {
    const want = Math.atan2(move.y, move.x);
    let turn = want - cart.angle;
    while (turn > Math.PI) turn -= Math.PI * 2;
    while (turn < -Math.PI) turn += Math.PI * 2;
    cart.angle += clamp(turn, -2.4 * dt, 2.4 * dt);
    const aligned = Math.cos(turn);
    cart.speed += (aligned > 0.25 ? 300 : -260) * dt;
  } else {
    cart.speed -= 340 * dt;
  }
  cart.speed = clamp(cart.speed, 0, topSpeed);

  const dx = Math.cos(cart.angle) * cart.speed * dt;
  const dy = Math.sin(cart.angle) * cart.speed * dt;
  const beforeX = cart.x;
  const beforeY = cart.y;
  tryMove(cart, dx, dy, 30);
  if (Math.abs(cart.x - beforeX) + Math.abs(cart.y - beforeY) < Math.abs(dx) + Math.abs(dy) * 0.2 && cart.speed > 60) {
    cart.speed *= 0.55; // bumped into the world; the horse objects
  }
  cart.wheel += (cart.speed * dt) / 17;

  // The rider sits on the bench; the camera follows the cart.
  const p = state.player;
  p.x = cart.x - Math.cos(cart.angle) * 6;
  p.y = cart.y - Math.sin(cart.angle) * 6;
  p.angle = cart.angle;
  p.face = Math.cos(cart.angle) >= 0 ? 1 : -1;
  p.moving = cart.speed > 24;
  p.speedNorm = clamp(cart.speed / 472, 0, 1);
  p.stamina = clamp(p.stamina + dt * 0.2, 0, 1);

  if (cart.speed > 70) {
    cart.hoofTimer -= dt * (0.6 + cart.speed / 300);
    if (cart.hoofTimer <= 0) {
      cart.hoofTimer = 0.3;
      sfx.hoof();
      spawnParticle(state, {
        x: cart.x - Math.cos(cart.angle) * 46 + (Math.random() - 0.5) * 26,
        y: cart.y - Math.sin(cart.angle) * 46 + 18,
        vx: -Math.cos(cart.angle) * 40, vy: -22,
        maxLife: 0.8, size: 9, color: 'rgba(226,204,164,0.5)', kind: 'puff',
      });
    }
  }
}

// ---- villagers and animals -------------------------------------------------
export function updateVillagers(state, dt) {
  for (const npc of state.npcs) {
    npc.timer -= dt;
    const dHome = dist(npc.x, npc.y, npc.home[0], npc.home[1]);
    if (npc.timer <= 0) {
      npc.timer = 2.5 + Math.random() * 4;
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * npc.wander;
      npc.tx = npc.home[0] + Math.cos(a) * r;
      npc.ty = npc.home[1] + Math.sin(a) * r * 0.7;
      if (!walkable(npc.tx, npc.ty)) { npc.tx = npc.home[0]; npc.ty = npc.home[1]; }
    }
    const dx = npc.tx - npc.x;
    const dy = npc.ty - npc.y;
    const d = Math.hypot(dx, dy);
    npc.moving = d > 8 && dHome < npc.wander + 90;
    if (npc.moving) {
      const sp = npc.small ? 92 : 58;
      npc.x += (dx / d) * sp * dt;
      npc.y += (dy / d) * sp * dt;
      npc.phase += dt * 8;
      if (dx !== 0) npc.face = dx > 0 ? 1 : -1;
    }
  }
}

export function updateAnimals(state, dt) {
  const p = state.player;
  for (const a of state.animals) {
    a.timer -= dt;
    const dPlayer = dist(a.x, a.y, p.x, p.y);
    if (a.kind === 'deer' && dPlayer < 190) {
      // Startle and bound away from the traveller.
      const ang = Math.atan2(a.y - p.y, a.x - p.x);
      a.tx = a.x + Math.cos(ang) * 320;
      a.ty = a.y + Math.sin(ang) * 320;
      a.timer = 1.2;
    } else if (a.timer <= 0) {
      a.timer = 3 + Math.random() * 5;
      const ang = Math.random() * Math.PI * 2;
      const r = 40 + Math.random() * 190;
      a.tx = a.home[0] + Math.cos(ang) * r;
      a.ty = a.home[1] + Math.sin(ang) * r * 0.65;
      if (a.kind !== 'duck' && !walkable(a.tx, a.ty)) { a.tx = a.x; a.ty = a.y; }
    }
    const dx = a.tx - a.x;
    const dy = a.ty - a.y;
    const d = Math.hypot(dx, dy);
    a.moving = d > 10;
    if (a.moving) {
      const sp = a.kind === 'deer' ? (dPlayer < 240 ? 265 : 95) : a.kind === 'duck' ? 34 : 42;
      a.x += (dx / d) * sp * dt;
      a.y += (dy / d) * sp * dt;
      a.phase += dt * (a.kind === 'deer' ? 11 : 6);
      if (dx !== 0) a.face = dx > 0 ? 1 : -1;
    }
  }
  for (const b of state.birds) {
    b.x += b.vx * dt;
    b.y += b.vy * dt + Math.sin(state.time * 0.7 + b.phase) * 14 * dt;
    if (b.x > 3520) { b.x = -120; b.y = 200 + Math.random() * 2000; }
  }
}
