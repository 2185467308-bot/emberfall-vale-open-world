// input.js — keyboard and mouse, translated into plain intentions:
// a move vector, sprint, and one-shot presses the game polls for.

export const input = {
  keys: new Set(),
  pressed: new Set(), // keys that went down since last poll
  mouseX: 0,
  mouseY: 0,
  clicked: null, // {x, y} in screen pixels, consumed by the game
  touchX: 0,
  touchY: 0,
  touchSprint: false,
};

const GAME_KEYS = new Set([
  'KeyW', 'KeyA', 'KeyS', 'KeyD',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'Space', 'ShiftLeft', 'ShiftRight',
]);

export function attachInput(canvas) {
  window.addEventListener('keydown', (e) => {
    if (GAME_KEYS.has(e.code)) e.preventDefault();
    if (!e.repeat) input.pressed.add(e.code);
    input.keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => input.keys.delete(e.code));
  window.addEventListener('blur', () => input.keys.clear());
  canvas.addEventListener('mousemove', (e) => {
    input.mouseX = e.clientX;
    input.mouseY = e.clientY;
  });
  canvas.addEventListener('mousedown', (e) => {
    input.mouseX = e.clientX;
    input.mouseY = e.clientY;
    input.clicked = { x: e.clientX, y: e.clientY };
  });
  // Touch: drag anywhere on the left two-thirds = virtual joystick
  // (push far to sprint); tap on the right third = click / interact.
  let joy = null;
  canvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (t.clientX < window.innerWidth * 0.66 && !joy) {
        joy = { id: t.identifier, ox: t.clientX, oy: t.clientY };
      } else {
        input.mouseX = t.clientX;
        input.mouseY = t.clientY;
        input.clicked = { x: t.clientX, y: t.clientY };
        input.pressed.add('KeyE');
      }
    }
  }, { passive: false });
  canvas.addEventListener('touchmove', (e) => {
    e.preventDefault();
    if (!joy) return;
    for (const t of e.changedTouches) {
      if (t.identifier !== joy.id) continue;
      const dx = t.clientX - joy.ox;
      const dy = t.clientY - joy.oy;
      const len = Math.hypot(dx, dy);
      const dead = 12;
      if (len < dead) { input.touchX = 0; input.touchY = 0; input.touchSprint = false; }
      else {
        const m = Math.min(1, (len - dead) / 55);
        input.touchX = (dx / len) * m;
        input.touchY = (dy / len) * m;
        input.touchSprint = len > 95;
      }
    }
  }, { passive: false });
  const endTouch = (e) => {
    if (!joy) return;
    for (const t of e.changedTouches) {
      if (t.identifier === joy.id) {
        joy = null;
        input.touchX = 0; input.touchY = 0; input.touchSprint = false;
      }
    }
  };
  canvas.addEventListener('touchend', endTouch);
  canvas.addEventListener('touchcancel', endTouch);
}

// -1..1 on each axis, diagonals normalised by the caller.
export function moveVector() {
  const k = input.keys;
  let x = 0;
  let y = 0;
  if (k.has('KeyA') || k.has('ArrowLeft')) x -= 1;
  if (k.has('KeyD') || k.has('ArrowRight')) x += 1;
  if (k.has('KeyW') || k.has('ArrowUp')) y -= 1;
  if (k.has('KeyS') || k.has('ArrowDown')) y += 1;
  if (x === 0 && y === 0) { x = input.touchX; y = input.touchY; }
  return { x, y };
}

export function sprintHeld() {
  return input.keys.has('ShiftLeft') || input.keys.has('ShiftRight') || input.touchSprint;
}

// True once per physical press.
export function wasPressed(code) {
  if (!input.pressed.has(code)) return false;
  input.pressed.delete(code);
  return true;
}

export function endFrame() {
  input.pressed.clear();
  input.clicked = null;
}
