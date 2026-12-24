// input.js — keyboard and mouse, translated into plain intentions:
// a move vector, sprint, and one-shot presses the game polls for.

export const input = {
  keys: new Set(),
  pressed: new Set(), // keys that went down since last poll
  mouseX: 0,
  mouseY: 0,
  clicked: null, // {x, y} in screen pixels, consumed by the game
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
  return { x, y };
}

export function sprintHeld() {
  return input.keys.has('ShiftLeft') || input.keys.has('ShiftRight');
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
