// Mouse and keyboard: click a card then a channel, or 1–7 + Q/W/E.
// Hit-testing reuses the renderer's own layout rectangles.

import {
  AGAIN_BUTTON, BURN_BUTTON, END_BUTTON, START_BUTTON,
  handCardRect, laneRect, rivalRect,
} from './render.js';

function inside(r, x, y) {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

// Returns what the pointer is over, for hover lifts and clicks alike.
export function hitTest(ui, state, x, y) {
  if (ui.screen === 'title') {
    if (inside(START_BUTTON, x, y)) return { kind: 'start' };
    for (let i = 0; i < 3; i++) if (inside(rivalRect(i), x, y)) return { kind: 'rival', index: i };
    return { kind: 'none' };
  }
  if (state.phase === 'won' || state.phase === 'lost') {
    if (inside(AGAIN_BUTTON, x, y)) return { kind: 'again' };
    return { kind: 'none' };
  }
  if (inside(END_BUTTON, x, y)) return { kind: 'end' };
  if (inside(BURN_BUTTON, x, y)) return { kind: 'burn' };
  const n = state.you.hand.length;
  for (let i = n - 1; i >= 0; i--) {
    const r = handCardRect(i, n);
    const lift = state.selected === i ? 30 : 0;
    if (inside({ ...r, y: r.y - lift }, x, y)) return { kind: 'hand', index: i };
  }
  for (let lane = 0; lane < 3; lane++) {
    if (inside(laneRect(lane, 'you'), x, y)) return { kind: 'lane', lane };
  }
  return { kind: 'none' };
}

export function bindInput(canvas, ui, actions) {
  const toLocal = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) / rect.width * 1280,
      y: (event.clientY - rect.top) / rect.height * 800,
    };
  };
  canvas.addEventListener('pointermove', (event) => {
    const { x, y } = toLocal(event);
    actions.hover(x, y);
  });
  canvas.addEventListener('pointerdown', (event) => {
    const { x, y } = toLocal(event);
    actions.click(x, y);
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (key === 'enter' || key === ' ') { actions.confirm(); event.preventDefault(); }
    else if (key === 'escape') actions.escape();
    else if (key === 'm') actions.mute();
    else if (key === 'b') actions.burn();
    else if (key >= '1' && key <= '7') actions.pick(Number(key) - 1);
    else if (key === 'q') actions.lane(0);
    else if (key === 'w') actions.lane(1);
    else if (key === 'e') actions.lane(2);
  });
}
