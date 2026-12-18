// Rival brain: readable, counterable, and better as the ladder climbs.
// At the start of your turn the rival telegraphs its intent — the exact
// card and lane it will play after you end your turn — so every hand is
// a decision about answering, racing, or ignoring that threat.

import { LANES } from './config.js';
import { legalPlays, strikePower } from './state.js';

// Score one candidate play from the rival's point of view.
export function scorePlay(state, play) {
  const { card, lane } = play;
  const mine = state.you.lanes[lane];
  const pow = card.power + (card.suit === state.tide ? 2 : 0);
  let score = pow * 2 + card.guard - card.cost * 1.2;
  if (!mine) {
    score += pow * 1.6; // unopposed lantern damage next clash
  } else {
    const foePow = strikePower(state, mine);
    if (pow >= mine.hp) score += 6 + mine.cost; // a clean kill
    if (card.ability === 'pierce') score += Math.max(0, pow - mine.hp) * 1.5;
    if (foePow >= card.guard && card.ability !== 'swift') score -= 4; // dies for nothing
    if (card.ability === 'swift' && pow >= mine.hp) score += 3;
    if (card.ability === 'snuff') score += Math.min(2, foePow) * 1.4;
  }
  if (card.ability === 'splash') {
    for (const l of [lane - 1, lane + 1]) if (state.you.lanes[l]) score += 2.2;
  }
  if (card.ability === 'kindle') score += 1.8;
  if (card.ability === 'mend') score += state.foe.life < state.foe.maxLife - 3 ? 2.4 : 0.4;
  if (card.suit === state.tide) score += 1.5; // play into the tide
  // Lethal awareness: never leave lantern damage on the table.
  if (!mine && pow >= state.you.life) score += 100;
  return score;
}

function rankedPlays(state) {
  return legalPlays(state, state.foe)
    .map((play) => ({ ...play, score: scorePlay(state, play) }))
    .sort((a, b) => b.score - a.score);
}

// Choose (and publish) the telegraphed intent for this round. Low-skill
// rivals sometimes telegraph a weaker line; the King almost never does.
export function telegraphIntent(state) {
  const ranked = rankedPlays(state);
  if (!ranked.length) { state.intent = null; return null; }
  const skill = state.rival.skill;
  let pick = ranked[0];
  if (state.rng.next() > skill && ranked.length > 1) {
    pick = ranked[Math.min(ranked.length - 1, 1 + state.rng.int(2))];
  }
  state.intent = { handIndex: pick.handIndex, lane: pick.lane, card: pick.card };
  return state.intent;
}

export function intentLine(state) {
  if (!state.intent) return `${state.rival.name} has no play telegraphed.`;
  const { card, lane } = state.intent;
  return `Intent: ${card.name} (${card.power}/${card.guard}) → ${LANES[lane].name}. Answer it, race it, or burn for wax.`;
}

// After the player ends the turn: honour the telegraph if it is still
// legal, then spend leftover wax on extra cards (more at higher skill).
export function rivalTurnPlays(state) {
  const plays = [];
  const foe = state.foe;
  let wax = foe.wax;
  const usedLanes = new Set();
  const usedCards = new Set();

  const take = (handIndex, lane) => {
    const card = foe.hand[handIndex];
    if (!card || usedCards.has(card.uid) || usedLanes.has(lane) || foe.lanes[lane]) return false;
    if (card.cost > wax) return false;
    wax -= card.cost;
    usedCards.add(card.uid);
    usedLanes.add(lane);
    plays.push({ handIndex, lane, card });
    return true;
  };

  if (state.intent) take(state.intent.handIndex, state.intent.lane);

  // Extra plays: simulate greedily on the remaining wax and lanes.
  // Only the King adds an untelegraphed second card; earlier rivals are
  // exactly as readable as their intent promises.
  const extraBudget = state.rival.skill > 0.8 ? 1 : 0;
  for (let extra = 0; extra < extraBudget; extra++) {
    const candidates = [];
    foe.hand.forEach((card, handIndex) => {
      if (usedCards.has(card.uid) || card.cost > wax) return;
      LANES.forEach((_, lane) => {
        if (foe.lanes[lane] || usedLanes.has(lane)) return;
        candidates.push({ handIndex, lane, card, score: scorePlay(state, { handIndex, lane, card }) });
      });
    });
    candidates.sort((a, b) => b.score - a.score);
    if (!candidates.length || candidates[0].score < 3) break;
    take(candidates[0].handIndex, candidates[0].lane);
  }

  // Hand indices shift as cards leave the hand: play highest index first.
  return plays.sort((a, b) => b.handIndex - a.handIndex);
}
