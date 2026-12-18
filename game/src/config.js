// Lanternfall — card pool, suits, rivals and tuning constants.
// Four suits, told apart by colour AND shape: Ember is a flame, Wave a
// droplet, Moon a crescent, Stag an antler. Each round the tide favours
// one suit; its cards strike for +2.

export const SUITS = {
  ember: { name: 'Ember', shape: 'flame',    color: '#ff7a3c', deep: '#7a2d12', pale: '#ffd9b8' },
  wave:  { name: 'Wave',  shape: 'droplet',  color: '#35b6e8', deep: '#0d4a66', pale: '#c8efff' },
  moon:  { name: 'Moon',  shape: 'crescent', color: '#b78cff', deep: '#3d2470', pale: '#e6dbff' },
  stag:  { name: 'Stag',  shape: 'antler',   color: '#7ed957', deep: '#2c5c1c', pale: '#dcffc4' },
};
export const SUIT_KEYS = Object.keys(SUITS);

// ability: splash = 1 damage to foes in neighbouring lanes when played
// pierce = excess clash damage spills onto the rival's lanterns
// swift  = strikes first in its lane   snuff = -2 power to the foe opposite
// kindle = draw a card when played     mend  = restore 2 lanterns when played
export const CARDS = [
  { id: 'cinder-imp',    name: 'Cinder Imp',    suit: 'ember', cost: 1, power: 2, guard: 1, ability: 'swift',  text: 'Swift — strikes first.' },
  { id: 'lantern-fox',   name: 'Lantern Fox',   suit: 'ember', cost: 2, power: 3, guard: 2, ability: 'kindle', text: 'Kindle — draw a card.' },
  { id: 'ash-duelist',   name: 'Ash Duelist',   suit: 'ember', cost: 3, power: 4, guard: 3, ability: 'pierce', text: 'Pierce — excess hits lanterns.' },
  { id: 'pyre-knight',   name: 'Pyre Knight',   suit: 'ember', cost: 5, power: 7, guard: 5, ability: 'splash', text: 'Splash — 1 to neighbouring foes.' },
  { id: 'ember-witch',   name: 'Ember Witch',   suit: 'ember', cost: 4, power: 5, guard: 3, ability: 'snuff',  text: 'Snuff — foe opposite −2 power.' },
  { id: 'tide-sprite',   name: 'Tide Sprite',   suit: 'wave',  cost: 1, power: 1, guard: 3, ability: 'mend',   text: 'Mend — restore 2 lanterns.' },
  { id: 'river-lancer',  name: 'River Lancer',  suit: 'wave',  cost: 2, power: 3, guard: 3, ability: 'pierce', text: 'Pierce — excess hits lanterns.' },
  { id: 'brine-warden',  name: 'Brine Warden',  suit: 'wave',  cost: 3, power: 2, guard: 6, ability: 'splash', text: 'Splash — 1 to neighbouring foes.' },
  { id: 'flood-herald',  name: 'Flood Herald',  suit: 'wave',  cost: 4, power: 5, guard: 4, ability: 'kindle', text: 'Kindle — draw a card.' },
  { id: 'drowned-queen', name: 'Drowned Queen', suit: 'wave',  cost: 6, power: 7, guard: 7, ability: 'mend',   text: 'Mend — restore 2 lanterns.' },
  { id: 'moth-oracle',   name: 'Moth Oracle',   suit: 'moon',  cost: 1, power: 2, guard: 2, ability: 'kindle', text: 'Kindle — draw a card.' },
  { id: 'veil-thief',    name: 'Veil Thief',    suit: 'moon',  cost: 2, power: 4, guard: 1, ability: 'swift',  text: 'Swift — strikes first.' },
  { id: 'eclipse-monk',  name: 'Eclipse Monk',  suit: 'moon',  cost: 3, power: 3, guard: 5, ability: 'snuff',  text: 'Snuff — foe opposite −2 power.' },
  { id: 'starfall-ace',  name: 'Starfall Ace',  suit: 'moon',  cost: 4, power: 6, guard: 2, ability: 'pierce', text: 'Pierce — excess hits lanterns.' },
  { id: 'night-sovereign', name: 'Night Sovereign', suit: 'moon', cost: 6, power: 8, guard: 5, ability: 'splash', text: 'Splash — 1 to neighbouring foes.' },
  { id: 'moss-fawn',     name: 'Moss Fawn',     suit: 'stag',  cost: 1, power: 2, guard: 2, ability: 'mend',   text: 'Mend — restore 2 lanterns.' },
  { id: 'briar-ranger',  name: 'Briar Ranger',  suit: 'stag',  cost: 2, power: 3, guard: 2, ability: 'splash', text: 'Splash — 1 to neighbouring foes.' },
  { id: 'antler-guard',  name: 'Antler Guard',  suit: 'stag',  cost: 3, power: 3, guard: 6, ability: 'swift',  text: 'Swift — strikes first.' },
  { id: 'grove-titan',   name: 'Grove Titan',   suit: 'stag',  cost: 5, power: 6, guard: 8, ability: 'mend',   text: 'Mend — restore 2 lanterns.' },
  { id: 'thorn-duchess', name: 'Thorn Duchess', suit: 'stag',  cost: 4, power: 5, guard: 4, ability: 'snuff',  text: 'Snuff — foe opposite −2 power.' },
];
export const CARD_BY_ID = Object.fromEntries(CARDS.map((c) => [c.id, c]));

// A 26-card court deck: two copies of the cheap court, one of each royal.
export function buildDeckIds() {
  const ids = [];
  for (const c of CARDS) {
    ids.push(c.id);
    if (c.cost <= 3) ids.push(c.id);
  }
  return ids; // 20 + 10 = 30, trimmed by the caller to DECK_SIZE
}

export const LANES = [
  { name: 'West Channel', key: 'Q' },
  { name: 'Lantern Deep', key: 'W' },
  { name: 'East Channel', key: 'E' },
];

export const RIVALS = [
  { name: 'Pip the Ferryman', title: 'He rows the losers home.', life: 18, skill: 0.35, hue: '#35b6e8',
    blurb: 'A gentle first duel. Watch his telegraphed card and answer it.' },
  { name: 'Sister Brine', title: 'She counts every candle twice.', life: 20, skill: 0.65, hue: '#b78cff',
    blurb: 'She plays for the tide and punishes empty lanes.' },
  { name: 'The Drowned King', title: 'His court still burns under water.', life: 24, skill: 0.95, hue: '#ff7a3c',
    blurb: 'Near-perfect lane math. Burn cards for wax; never waste a tide.' },
];

export const TUNING = {
  playerLife: 20,
  openingHand: 5,
  handCap: 7,
  deckSize: 26,
  waxStart: 3,
  waxCap: 8,
  tideBonus: 2,
  burnWax: 1,
};
