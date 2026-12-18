// Screenshot scenes (?shot=title|play|win|loss&seed=N): real game states
// built through the same rules engine, so every screenshot is a genuine
// render of the game's own code — title, mid-duel table, win, loss.

import { makeCard, newMatch, say } from './state.js';
import { telegraphIntent } from './ai.js';

export function shotFromUrl() {
  const q = new URLSearchParams(location.search);
  const shot = q.get('shot');
  return ['title', 'play', 'win', 'loss'].includes(shot) ? shot : null;
}

function place(state, side, lane, id, hp) {
  const card = makeCard(id);
  if (hp != null) card.hp = hp;
  side.lanes[lane] = card;
  return card;
}

function setHand(side, ids) {
  side.hand = ids.map(makeCard);
}

// A rich mid-duel: both boards developed, tide live, intent telegraphed,
// a full hand with affordable and tide-glow choices.
export function playScene(rng) {
  const state = newMatch(rng, 1); // Sister Brine
  state.round = 5;
  state.tide = 'ember';
  state.you.life = 14;
  state.foe.life = 11;
  state.you.wax = 5; state.you.waxMax = 7;
  state.foe.wax = 6; state.foe.waxMax = 7;
  place(state, state.foe, 0, 'brine-warden', 4);
  place(state, state.foe, 1, 'veil-thief', 1);
  place(state, state.foe, 2, 'antler-guard', 6);
  place(state, state.you, 0, 'lantern-fox', 2);
  place(state, state.you, 1, 'ash-duelist', 3);
  // East channel left open: the decision the screenshot asks about.
  setHand(state.you, ['pyre-knight', 'moth-oracle', 'river-lancer', 'thorn-duchess', 'tide-sprite']);
  setHand(state.foe, ['ember-witch', 'moss-fawn', 'starfall-ace', 'briar-ranger']);
  state.selected = 0; // Pyre Knight picked, lanes lit
  state.log = [];
  say(state, 'Round 5 — the tide favours ember. Wax refills to 7.');
  say(state, 'Ash Duelist pierces through: −2 lanterns.');
  say(state, 'Sister Brine plays Veil Thief (4/1) in Lantern Deep.');
  say(state, 'You play Lantern Fox (3/2) in West Channel.');
  telegraphIntent(state);
  // Force the most readable intent for the cover: Ember Witch east.
  const idx = state.foe.hand.findIndex((c) => c.id === 'ember-witch');
  if (idx >= 0) state.intent = { handIndex: idx, lane: 2, card: state.foe.hand[idx] };
  return state;
}

export function winScene(rng) {
  const state = playScene(rng);
  state.phase = 'won';
  state.winner = 'you';
  state.rivalIndex = 2;
  state.rival = { ...state.rival, name: 'The Drowned King' };
  state.you.life = 9;
  state.foe.life = 0;
  state.round = 11;
  state.you.played = 17;
  state.intent = null;
  state.selected = -1;
  return state;
}

export function lossScene(rng) {
  const state = playScene(rng);
  state.phase = 'lost';
  state.winner = 'foe';
  state.you.life = 0;
  state.foe.life = 7;
  state.round = 9;
  state.you.played = 14;
  state.intent = null;
  state.selected = -1;
  return state;
}
