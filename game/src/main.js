// Lanternfall — entry point. Wires rules, rival AI, renderer, input
// and sound into one duel loop, with a three-rival ladder to climb.

import { RIVALS } from './config.js';
import { makeRng, seedFromUrl } from './random.js';
import { burnCard, endTurn, newMatch, playCard } from './state.js';
import { rivalTurnPlays, telegraphIntent } from './ai.js';
import { H, W, drawMatch, drawTitle, spawnFx, updateFx } from './render.js';
import { bindInput, hitTest } from './input.js';
import { isMuted, setMuted, sfx } from './audio.js';
import { lossScene, playScene, shotFromUrl, winScene } from './shots.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const ctx = canvas.getContext('2d');

const ui = { screen: 'title', rivalIndex: 0, cleared: [false, false, false], hover: null, hoverHand: -1 };
let rng = makeRng(seedFromUrl());
let state = null;
let clashTimer = 0;

function announce(message) {
  if (statusEl) statusEl.textContent = message;
}

function startMatch(rivalIndex) {
  ui.rivalIndex = rivalIndex;
  rng = makeRng(seedFromUrl() + rivalIndex * 7919 + Math.floor(Math.random() * 100000));
  state = newMatch(rng, rivalIndex);
  telegraphIntent(state);
  ui.screen = 'match';
  announce(`Duel against ${RIVALS[rivalIndex].name}. Round 1, tide favours ${state.tide}.`);
}

function drainEvents() {
  if (!state) return;
  for (const event of state.events.splice(0)) {
    spawnFx(event, state);
    if (event.kind === 'play') sfx.play();
    else if (event.kind === 'clash') sfx.clash();
    else if (event.kind === 'lanterns') sfx.lantern();
    else if (event.kind === 'mend') sfx.mend();
    else if (event.kind === 'burn') sfx.burn();
  }
  if (state.phase === 'won') { sfx.win(); ui.cleared[state.rivalIndex] = true; }
  if (state.phase === 'lost') sfx.lose();
}

function tryPlay(lane) {
  if (!state || state.phase !== 'player' || state.selected < 0) return;
  const card = state.you.hand[state.selected];
  if (!card) return;
  if (card.cost > state.you.wax) { announce(`${card.name} costs ${card.cost} wax — burn a card or end the turn.`); return; }
  if (state.you.lanes[lane]) { announce('That channel is occupied.'); return; }
  if (playCard(state, state.you, state.selected, lane)) {
    state.selected = -1;
    drainEvents();
  }
}

const actions = {
  hover(x, y) {
    const hit = hitTest(ui, state, x, y);
    ui.hover = ['start', 'end', 'burn', 'again'].includes(hit.kind) ? hit.kind : null;
    ui.hoverHand = hit.kind === 'hand' ? hit.index : -1;
    canvas.style.cursor = hit.kind === 'none' ? 'default' : 'pointer';
  },
  click(x, y) {
    const hit = hitTest(ui, state, x, y);
    if (hit.kind === 'rival') { ui.rivalIndex = hit.index; sfx.select(); }
    else if (hit.kind === 'start') startMatch(ui.rivalIndex);
    else if (hit.kind === 'again') advanceAfterEnd();
    else if (hit.kind === 'hand') actions.pick(hit.index);
    else if (hit.kind === 'lane') tryPlay(hit.lane);
    else if (hit.kind === 'end') actions.confirm();
    else if (hit.kind === 'burn') actions.burn();
  },
  pick(index) {
    if (!state || state.phase !== 'player') return;
    if (index < 0 || index >= state.you.hand.length) return;
    state.selected = state.selected === index ? -1 : index;
    sfx.select();
    const card = state.you.hand[index];
    announce(`${card.name}, cost ${card.cost}, power ${card.power}, guard ${card.guard}. ${card.text}`);
  },
  lane(lane) { tryPlay(lane); },
  burn() {
    if (!state || state.selected < 0) return;
    if (burnCard(state, state.selected)) drainEvents();
  },
  confirm() {
    if (ui.screen === 'title') { startMatch(ui.rivalIndex); return; }
    if (!state) return;
    if (state.phase === 'won' || state.phase === 'lost') { advanceAfterEnd(); return; }
    if (state.phase !== 'player' || clashTimer > 0) return;
    // Rival honours its telegraph, lanes clash, a new round dawns.
    endTurn(state, rivalTurnPlays(state));
    clashTimer = 0.9;
    drainEvents();
    if (state.phase === 'player') telegraphIntent(state);
    announce(state.log[state.log.length - 1] || '');
  },
  escape() {
    if (state && state.selected >= 0) state.selected = -1;
    else if (ui.screen === 'match') ui.screen = 'title';
  },
  mute() {
    setMuted(!isMuted());
    announce(isMuted() ? 'Sound off.' : 'Sound on.');
  },
};

function advanceAfterEnd() {
  if (!state) return;
  if (state.phase === 'won' && state.rivalIndex < RIVALS.length - 1) {
    startMatch(state.rivalIndex + 1);
  } else if (state.phase === 'won') {
    ui.screen = 'title';
    ui.rivalIndex = 0;
  } else {
    startMatch(state.rivalIndex);
  }
}

function resize() {
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas.width = Math.round(W * scale * (window.devicePixelRatio || 1));
  canvas.height = Math.round(H * scale * (window.devicePixelRatio || 1));
  canvas.style.width = `${Math.round(W * scale)}px`;
  canvas.style.height = `${Math.round(H * scale)}px`;
}
window.addEventListener('resize', resize);
resize();
bindInput(canvas, ui, actions);

// Screenshot scenes render one exact state through the same draw path.
const shot = shotFromUrl();
if (shot === 'play') { state = playScene(makeRng(seedFromUrl())); ui.screen = 'match'; }
else if (shot === 'win') { state = winScene(makeRng(seedFromUrl())); ui.screen = 'match'; }
else if (shot === 'loss') { state = lossScene(makeRng(seedFromUrl())); ui.screen = 'match'; }
else if (shot === 'title') { ui.screen = 'title'; ui.cleared = [true, false, false]; }

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (clashTimer > 0) clashTimer -= dt;
  updateFx(dt);
  ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
  if (ui.screen === 'title' || !state) drawTitle(ctx, ui, now / 1000);
  else drawMatch(ctx, state, ui, now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
