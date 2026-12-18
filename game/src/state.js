// Lanternfall rules engine: decks, hands, lanes, tide, clashes.
// Pure state transitions; render.js only draws what is here, ai.js only
// chooses moves. Every transition appends to state.log and state.events
// (events drive animation and floating damage numbers).

import { CARD_BY_ID, LANES, RIVALS, SUIT_KEYS, TUNING, buildDeckIds } from './config.js';

let uid = 1;
export function makeCard(id) {
  const base = CARD_BY_ID[id];
  return { uid: uid++, id, name: base.name, suit: base.suit, cost: base.cost,
           power: base.power, guard: base.guard, hp: base.guard,
           ability: base.ability, text: base.text, bornRound: 0 };
}

function makeSide(life) {
  return { life, maxLife: life, deck: [], hand: [], lanes: [null, null, null],
           wax: TUNING.waxStart, waxMax: TUNING.waxStart, fatigue: 0, played: 0 };
}

export function newMatch(rng, rivalIndex) {
  const rival = RIVALS[rivalIndex];
  const state = {
    rng, rivalIndex, rival, round: 1, phase: 'player', // player|clash|won|lost
    tide: SUIT_KEYS[rng.int(4)],
    you: makeSide(TUNING.playerLife),
    foe: makeSide(rival.life),
    intent: null, selected: -1, log: [], events: [], winner: null,
  };
  for (const side of [state.you, state.foe]) {
    const ids = rng.shuffle(buildDeckIds()).slice(0, TUNING.deckSize);
    side.deck = ids.map(makeCard);
    for (let i = 0; i < TUNING.openingHand; i++) drawCard(state, side, true);
  }
  say(state, `Round 1 — the tide favours ${state.tide}. ${rival.name} waits across the water.`);
  return state;
}

export function say(state, line) {
  state.log.push(line);
  if (state.log.length > 40) state.log.shift();
}

export function drawCard(state, side, silent = false) {
  if (side.deck.length === 0) {
    side.fatigue += 1;
    side.life -= side.fatigue;
    if (!silent) say(state, `An empty deck gutters: −${side.fatigue} lanterns.`);
    state.events.push({ kind: 'fatigue', side: side === state.you ? 'you' : 'foe', amount: side.fatigue });
    return null;
  }
  const card = side.deck.pop();
  if (side.hand.length >= TUNING.handCap) {
    if (!silent) say(state, `${card.name} drifts away — hand is full.`);
    return null;
  }
  side.hand.push(card);
  return card;
}

// Effective striking power, including the tide and snuff wounds.
export function strikePower(state, card) {
  if (!card) return 0;
  const tide = card.suit === state.tide ? TUNING.tideBonus : 0;
  return Math.max(0, card.power + tide - (card.snuffed || 0));
}

export function canPlay(state, side, handIndex, lane) {
  const card = side.hand[handIndex];
  return !!card && state.phase === 'player' || !!card && side === state.foe;
}

export function legalPlays(state, side) {
  const plays = [];
  side.hand.forEach((card, handIndex) => {
    if (card.cost > side.wax) return;
    LANES.forEach((_, lane) => {
      if (!side.lanes[lane]) plays.push({ handIndex, lane, card });
    });
  });
  return plays;
}

// Play hand[handIndex] into a lane. Returns true when it happened.
export function playCard(state, side, handIndex, lane) {
  const card = side.hand[handIndex];
  if (!card || side.lanes[lane] || card.cost > side.wax) return false;
  side.hand.splice(handIndex, 1);
  side.wax -= card.cost;
  card.bornRound = state.round;
  side.lanes[lane] = card;
  side.played += 1;
  const who = side === state.you ? 'You play' : `${state.rival.name} plays`;
  say(state, `${who} ${card.name} (${card.power}/${card.guard}) in ${LANES[lane].name}.`);
  state.events.push({ kind: 'play', side: side === state.you ? 'you' : 'foe', lane, card });
  applyOnPlay(state, side, lane, card);
  checkEnd(state);
  return true;
}

function applyOnPlay(state, side, lane, card) {
  const other = side === state.you ? state.foe : state.you;
  if (card.ability === 'splash') {
    for (const l of [lane - 1, lane + 1]) {
      const victim = other.lanes[l];
      if (victim) wound(state, other, l, 1, card.name);
    }
  } else if (card.ability === 'snuff') {
    const victim = other.lanes[lane];
    if (victim) {
      victim.snuffed = (victim.snuffed || 0) + 2;
      say(state, `${card.name} snuffs ${victim.name}: −2 power.`);
      state.events.push({ kind: 'snuff', lane, side: other === state.you ? 'you' : 'foe' });
    }
  } else if (card.ability === 'kindle') {
    const drawn = drawCard(state, side);
    if (drawn) say(state, `${card.name} kindles a new card.`);
  } else if (card.ability === 'mend') {
    const before = side.life;
    side.life = Math.min(side.maxLife, side.life + 2);
    if (side.life > before) say(state, `${card.name} relights ${side.life - before} lanterns.`);
    state.events.push({ kind: 'mend', side: side === state.you ? 'you' : 'foe', amount: side.life - before });
  }
}

export function wound(state, side, lane, amount, source) {
  const card = side.lanes[lane];
  if (!card || amount <= 0) return 0;
  card.hp -= amount;
  state.events.push({ kind: 'hit', side: side === state.you ? 'you' : 'foe', lane, amount });
  if (card.hp <= 0) {
    side.lanes[lane] = null;
    say(state, `${card.name} sinks${source ? ` to ${source}` : ''}.`);
    state.events.push({ kind: 'sink', side: side === state.you ? 'you' : 'foe', lane, card });
  }
  return amount;
}

export function burnCard(state, handIndex) {
  const card = state.you.hand[handIndex];
  if (!card || state.phase !== 'player') return false;
  state.you.hand.splice(handIndex, 1);
  state.you.wax += TUNING.burnWax;
  say(state, `You burn ${card.name} for +${TUNING.burnWax} wax.`);
  state.events.push({ kind: 'burn', card });
  state.selected = -1;
  return true;
}

// One lane's clash. Swift cards strike before the reply; otherwise both
// strike together. Unopposed cards hit lanterns directly.
export function clashLane(state, lane) {
  const mine = state.you.lanes[lane];
  const theirs = state.foe.lanes[lane];
  if (!mine && !theirs) return;
  if (mine && !theirs) return hitLanterns(state, state.foe, lane, strikePower(state, mine), mine);
  if (theirs && !mine) return hitLanterns(state, state.you, lane, strikePower(state, theirs), theirs);

  const myPow = strikePower(state, mine);
  const foePow = strikePower(state, theirs);
  const mySwift = mine.ability === 'swift' && theirs.ability !== 'swift';
  const foeSwift = theirs.ability === 'swift' && mine.ability !== 'swift';
  say(state, `${LANES[lane].name}: ${mine.name} ${myPow} ⚔ ${theirs.name} ${foePow}.`);
  state.events.push({ kind: 'clash', lane });

  if (mySwift) {
    const excess = Math.max(0, myPow - theirs.hp);
    wound(state, state.foe, lane, myPow, mine.name);
    if (mine.ability === 'pierce' && excess) hitLanterns(state, state.foe, lane, excess, mine, true);
    if (state.foe.lanes[lane]) wound(state, state.you, lane, foePow, theirs.name);
  } else if (foeSwift) {
    const excess = Math.max(0, foePow - mine.hp);
    wound(state, state.you, lane, foePow, theirs.name);
    if (theirs.ability === 'pierce' && excess) hitLanterns(state, state.you, lane, excess, theirs, true);
    if (state.you.lanes[lane]) wound(state, state.foe, lane, myPow, mine.name);
  } else {
    const myExcess = Math.max(0, myPow - theirs.hp);
    const foeExcess = Math.max(0, foePow - mine.hp);
    wound(state, state.foe, lane, myPow, mine.name);
    wound(state, state.you, lane, foePow, theirs.name);
    if (mine.ability === 'pierce' && myExcess) hitLanterns(state, state.foe, lane, myExcess, mine, true);
    if (theirs.ability === 'pierce' && foeExcess) hitLanterns(state, state.you, lane, foeExcess, theirs, true);
  }
}

function hitLanterns(state, side, lane, amount, card, pierced = false) {
  if (amount <= 0) return;
  side.life -= amount;
  say(state, `${card.name} ${pierced ? 'pierces through' : 'strikes unopposed'}: −${amount} lanterns.`);
  state.events.push({ kind: 'lanterns', side: side === state.you ? 'you' : 'foe', lane, amount });
}

// End of the player's turn: rival plays its telegraphed intent (plus any
// extra affordable card at higher skill), then every lane clashes, then a
// new round dawns with fresh wax, a drawn card and a turning tide.
export function endTurn(state, rivalPlays) {
  if (state.phase !== 'player') return;
  state.phase = 'clash';
  state.selected = -1;
  for (const play of rivalPlays) playCard(state, state.foe, play.handIndex, play.lane);
  state.intent = null;
  for (let lane = 0; lane < 3; lane++) clashLane(state, lane);
  if (checkEnd(state)) return;

  state.round += 1;
  const order = SUIT_KEYS;
  state.tide = order[(order.indexOf(state.tide) + 1) % order.length];
  for (const side of [state.you, state.foe]) {
    side.waxMax = Math.min(TUNING.waxCap, TUNING.waxStart + state.round - 1);
    side.wax = side.waxMax;
    drawCard(state, side);
  }
  state.phase = 'player';
  say(state, `Round ${state.round} — the tide turns to ${state.tide}. Wax refills to ${state.you.waxMax}.`);
  checkEnd(state);
}

export function checkEnd(state) {
  if (state.phase === 'won' || state.phase === 'lost') return true;
  if (state.foe.life <= 0 && state.you.life > 0) {
    state.phase = 'won'; state.winner = 'you';
    say(state, `${state.rival.name}'s last lantern goes out. You win the crossing.`);
    return true;
  }
  if (state.you.life <= 0) {
    state.phase = 'lost'; state.winner = 'foe';
    say(state, `Your last lantern gutters out. ${state.rival.name} keeps the river.`);
    return true;
  }
  return false;
}

export function boardScore(state, side) {
  return side.lanes.reduce((sum, c) => sum + (c ? strikePower(state, c) + c.hp : 0), 0);
}
