// Lanternfall renderer: a candlelit river court drawn on one canvas.
// Cards are big and legible at thumbnail size — cost orb, suit shape in
// its own colour, power/guard badges, one line of ability text. The
// rival's hand (backs), its telegraphed intent card, both lantern
// totals, wax, tide and round are always on screen.

import { LANES, RIVALS, SUITS } from './config.js';
import { strikePower } from './state.js';
import { intentLine } from './ai.js';

export const W = 1280;
export const H = 800;
const LANE_X = [400, 680, 960];
const LANE_W = 252;

export function laneRect(lane, side) {
  const x = LANE_X[lane] - LANE_W / 2;
  return side === 'foe'
    ? { x, y: 118, w: LANE_W, h: 196 }
    : { x, y: 352, w: LANE_W, h: 196 };
}
export function handCardRect(i, n) {
  const w = 152, h = 212;
  const spread = Math.min(136, 830 / Math.max(1, n));
  const total = spread * (n - 1) + w;
  const x = 772 - total / 2 + i * spread;
  return { x, y: 574, w, h };
}
export const END_BUTTON = { x: 24, y: 648, w: 172, h: 54 };
export const BURN_BUTTON = { x: 24, y: 712, w: 172, h: 44 };
export function rivalRect(i) { return { x: 190 + i * 310, y: 430, w: 280, h: 196 }; }
export const START_BUTTON = { x: 490, y: 664, w: 300, h: 62 };
export const AGAIN_BUTTON = { x: 490, y: 600, w: 300, h: 62 };

// ---- floating damage numbers and candle sparks ----
const floaters = [];
const sparks = [];
export function spawnFx(event, state) {
  if (event.kind === 'hit' || event.kind === 'lanterns') {
    const r = laneRect(event.lane, event.side);
    floaters.push({ x: r.x + r.w / 2, y: r.y + 60, text: `−${event.amount}`,
                    color: event.kind === 'lanterns' ? '#ffd166' : '#ff8fa3', t: 0 });
    for (let i = 0; i < 14; i++) sparks.push(makeSpark(r.x + r.w / 2, r.y + 90));
  } else if (event.kind === 'mend' && event.amount > 0) {
    floaters.push({ x: event.side === 'you' ? 300 : 300, y: event.side === 'you' ? 620 : 70,
                    text: `+${event.amount} 🏮`, color: '#9dff9d', t: 0 });
  } else if (event.kind === 'play') {
    const r = laneRect(event.lane, event.side);
    for (let i = 0; i < 10; i++) sparks.push(makeSpark(r.x + r.w / 2, r.y + r.h / 2));
  } else if (event.kind === 'burn') {
    for (let i = 0; i < 18; i++) sparks.push(makeSpark(640, 680));
  }
}
function makeSpark(x, y) {
  const a = Math.random() * Math.PI * 2, v = 30 + Math.random() * 110;
  return { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, t: 0, life: 0.7 + Math.random() * 0.5 };
}
export function updateFx(dt) {
  for (const f of floaters) { f.t += dt; f.y -= 42 * dt; }
  for (const s of sparks) { s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 160 * dt; }
  for (let i = floaters.length - 1; i >= 0; i--) if (floaters[i].t > 1.3) floaters.splice(i, 1);
  for (let i = sparks.length - 1; i >= 0; i--) if (sparks[i].t > sparks[i].life) sparks.splice(i, 1);
}

// ---- small drawing helpers ----
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
function text(ctx, str, x, y, size, color, align = 'left', weight = '700', font = 'Georgia, serif') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}
function wrap(ctx, str, x, y, maxW, size, color, lineH = size + 4) {
  ctx.font = `600 ${size}px Georgia, serif`;
  const words = str.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    if (ctx.measureText(`${line} ${word}`).width > maxW && line) {
      text(ctx, line, x, yy, size, color, 'center', '600');
      line = word; yy += lineH;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line) text(ctx, line, x, yy, size, color, 'center', '600');
  return yy;
}

export function drawSuitShape(ctx, suit, x, y, s, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  if (suit === 'ember') { // flame
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.bezierCurveTo(s * 0.75, -s * 0.25, s * 0.55, s * 0.55, 0, s);
    ctx.bezierCurveTo(-s * 0.55, s * 0.55, -s * 0.75, -s * 0.25, 0, -s);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,240,200,0.9)';
    ctx.beginPath(); ctx.ellipse(0, s * 0.38, s * 0.26, s * 0.42, 0, 0, Math.PI * 2); ctx.fill();
  } else if (suit === 'wave') { // droplet
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.bezierCurveTo(s * 0.8, s * 0.1, s * 0.62, s * 0.85, 0, s);
    ctx.bezierCurveTo(-s * 0.62, s * 0.85, -s * 0.8, s * 0.1, 0, -s);
    ctx.fill();
    ctx.fillStyle = 'rgba(230,250,255,0.85)';
    ctx.beginPath(); ctx.ellipse(-s * 0.22, s * 0.3, s * 0.16, s * 0.3, 0.4, 0, Math.PI * 2); ctx.fill();
  } else if (suit === 'moon') { // crescent
    ctx.beginPath(); ctx.arc(0, 0, s * 0.92, 0, Math.PI * 2); ctx.fill();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath(); ctx.arc(s * 0.42, -s * 0.22, s * 0.78, 0, Math.PI * 2); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  } else { // antler
    ctx.lineWidth = Math.max(2.5, s * 0.2);
    ctx.lineCap = 'round';
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(dir * s * 0.12, s);
      ctx.quadraticCurveTo(dir * s * 0.55, s * 0.1, dir * s * 0.8, -s * 0.9);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(dir * s * 0.38, s * 0.28);
      ctx.quadraticCurveTo(dir * s * 0.75, s * 0.05, dir * s * 0.95, -s * 0.35);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(dir * s * 0.58, -s * 0.28);
      ctx.quadraticCurveTo(dir * s * 0.3, -s * 0.55, dir * s * 0.22, -s * 0.95);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function hashId(id) {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

// One face-up card. opts: {lift, selected, dim, tideGlow, strike}
export function drawCard(ctx, card, x, y, w, h, opts = {}) {
  const suit = SUITS[card.suit];
  const lift = opts.lift || 0;
  y -= lift;
  ctx.save();
  if (opts.dim) ctx.globalAlpha = 0.55;
  // shadow + body
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  rr(ctx, x + 4, y + 7, w, h, 14); ctx.fill();
  const body = ctx.createLinearGradient(x, y, x, y + h);
  body.addColorStop(0, '#fff8ea');
  body.addColorStop(1, suit.pale);
  ctx.fillStyle = body;
  rr(ctx, x, y, w, h, 14); ctx.fill();
  ctx.lineWidth = opts.selected ? 5 : 3;
  ctx.strokeStyle = opts.selected ? '#ffd166' : suit.deep;
  rr(ctx, x, y, w, h, 14); ctx.stroke();
  if (opts.tideGlow) {
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,209,102,0.85)';
    rr(ctx, x - 5, y - 5, w + 10, h + 10, 18); ctx.stroke();
  }
  // art window: night river, moon, suit emblem, drifting lanterns
  const ax = x + 9, ay = y + 34, aw = w - 18, ah = h * 0.37;
  const sky = ctx.createLinearGradient(ax, ay, ax, ay + ah);
  sky.addColorStop(0, suit.deep);
  sky.addColorStop(1, '#101a33');
  ctx.fillStyle = sky;
  rr(ctx, ax, ay, aw, ah, 9); ctx.fill();
  ctx.save();
  rr(ctx, ax, ay, aw, ah, 9); ctx.clip();
  const seed = hashId(card.id);
  for (let i = 0; i < 7; i++) {
    const lx = ax + ((seed >> (i * 3)) % 90) / 100 * aw + 6;
    const ly = ay + ah * (0.55 + ((seed >> (i * 2 + 1)) % 35) / 100);
    ctx.fillStyle = 'rgba(255,190,90,0.95)';
    ctx.beginPath(); ctx.ellipse(lx, ly, 4.5, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,190,90,0.25)';
    ctx.beginPath(); ctx.ellipse(lx, ly + 9, 7, 2.4, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,246,214,0.95)';
  ctx.beginPath(); ctx.arc(ax + aw - 20, ay + 18, 9, 0, Math.PI * 2); ctx.fill();
  drawSuitShape(ctx, card.suit, ax + aw / 2, ay + ah / 2, Math.min(30, ah * 0.34), suit.color);
  ctx.restore();
  ctx.lineWidth = 2; ctx.strokeStyle = suit.deep;
  rr(ctx, ax, ay, aw, ah, 9); ctx.stroke();
  // name + cost orb + suit pip (long royal names shrink to fit)
  const nameSize = w < 115 ? 11 : card.name.length > 13 ? 12.5 : card.name.length > 11 ? 14 : w > 140 ? 16 : 14;
  text(ctx, card.name, x + w / 2 + 7, y + 18, nameSize, '#2a1c10', 'center', '800');
  ctx.fillStyle = '#ffb703';
  ctx.beginPath(); ctx.arc(x + 19, y + 19, 15, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = 2.5; ctx.strokeStyle = '#8a5a00'; ctx.stroke();
  text(ctx, String(card.cost), x + 19, y + 20, 18, '#4a2f00', 'center', '900', 'Arial, sans-serif');
  drawSuitShape(ctx, card.suit, x + w - 18, y + 19, 10, suit.color);
  // ability text, kept clear of the power/guard badges below
  wrap(ctx, card.text, x + w / 2, ay + ah + 15, w - 34, w > 140 ? 13 : 11.5, '#4a3826', 15);
  // power / guard badges
  const by = y + h - 24;
  ctx.fillStyle = '#c92a2a';
  ctx.beginPath(); ctx.arc(x + 24, by, 17, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = 2.5; ctx.strokeStyle = '#6d0f0f'; ctx.stroke();
  const pow = opts.strike != null ? opts.strike : card.power;
  text(ctx, String(pow), x + 24, by + 1, 19, '#fff', 'center', '900', 'Arial, sans-serif');
  text(ctx, '⚔', x + 48, by + 1, 15, '#8a2b2b', 'center');
  ctx.fillStyle = '#1c6fb8';
  ctx.beginPath(); ctx.arc(x + w - 24, by, 17, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = 2.5; ctx.strokeStyle = '#0b3a63'; ctx.stroke();
  text(ctx, String(card.hp != null ? card.hp : card.guard), x + w - 24, by + 1, 19, '#fff', 'center', '900', 'Arial, sans-serif');
  text(ctx, '🛡', x + w - 50, by + 1, 14, '#1c6fb8', 'center');
  if (card.snuffed) text(ctx, `snuffed −${card.snuffed}`, x + w / 2, by + 1, 12, '#7a2d8f', 'center', '800');
  ctx.restore();
}

export function drawCardBack(ctx, x, y, w, h) {
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  rr(ctx, x + 3, y + 5, w, h, 12); ctx.fill();
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, '#27406e'); g.addColorStop(1, '#101a33');
  ctx.fillStyle = g;
  rr(ctx, x, y, w, h, 12); ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#d9a441';
  rr(ctx, x, y, w, h, 12); ctx.stroke();
  ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(217,164,65,0.55)';
  rr(ctx, x + 8, y + 8, w - 16, h - 16, 9); ctx.stroke();
  // a paper lantern on dark water
  ctx.fillStyle = '#ffb703';
  ctx.beginPath(); ctx.ellipse(x + w / 2, y + h / 2 - 6, w * 0.2, h * 0.17, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#b97a1e'; ctx.lineWidth = 2;
  for (const f of [-0.12, 0, 0.12]) {
    ctx.beginPath();
    ctx.ellipse(x + w / 2 + f * w, y + h / 2 - 6, w * 0.07, h * 0.17, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(140,200,255,0.7)';
  ctx.beginPath();
  ctx.moveTo(x + 14, y + h - 22);
  ctx.quadraticCurveTo(x + w / 2, y + h - 34, x + w - 14, y + h - 22);
  ctx.stroke();
  ctx.restore();
}

function drawBackdrop(ctx, t) {
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#0a1226');
  sky.addColorStop(0.55, '#14264a');
  sky.addColorStop(1, '#0d2b33');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  // moon + stars
  ctx.fillStyle = '#fdf3d0';
  ctx.beginPath(); ctx.arc(1180, 62, 34, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(253,243,208,0.16)';
  ctx.beginPath(); ctx.arc(1180, 62, 58, 0, Math.PI * 2); ctx.fill();
  for (let i = 0; i < 90; i++) {
    const sx = (i * 173) % W, sy = (i * 97) % 300;
    ctx.fillStyle = `rgba(255,255,255,${0.25 + 0.5 * Math.abs(Math.sin(t * 0.7 + i))})`;
    ctx.fillRect(sx, sy, 2, 2);
  }
  // far bank silhouette + pagoda roofs
  ctx.fillStyle = '#0a1830';
  ctx.beginPath();
  ctx.moveTo(0, 210);
  for (let x = 0; x <= W; x += 80) ctx.lineTo(x, 196 + Math.sin(x * 0.011) * 16);
  ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
  for (const px of [120, 1080]) {
    ctx.fillStyle = '#081226';
    ctx.fillRect(px, 118, 54, 92);
    for (let tier = 0; tier < 3; tier++) {
      const tw = 84 - tier * 18, ty = 118 - tier * 26;
      ctx.beginPath();
      ctx.moveTo(px + 27 - tw / 2, ty);
      ctx.lineTo(px + 27, ty - 20);
      ctx.lineTo(px + 27 + tw / 2, ty);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,190,90,0.9)';
    ctx.fillRect(px + 20, 150, 14, 18);
  }
  // river sheen + drifting lanterns
  for (let i = 0; i < 26; i++) {
    const lx = ((i * 211 + t * (6 + (i % 5) * 3)) % (W + 60)) - 30;
    const ly = 250 + ((i * 67) % 500);
    const flicker = 0.7 + 0.3 * Math.sin(t * 3 + i * 1.7);
    ctx.fillStyle = `rgba(255,${170 + (i % 40)},80,${0.5 * flicker})`;
    ctx.beginPath(); ctx.ellipse(lx, ly, 5, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = `rgba(255,190,90,${0.16 * flicker})`;
    ctx.beginPath(); ctx.ellipse(lx, ly + 11, 10, 3, 0, 0, Math.PI * 2); ctx.fill();
  }
}

function lanternRow(ctx, x, y, life, maxLife, alignRight = false) {
  const shown = Math.min(maxLife, 26);
  for (let i = 0; i < shown; i++) {
    const lx = alignRight ? x - i * 17 : x + i * 17;
    const lit = i < life;
    ctx.fillStyle = lit ? '#ffb703' : 'rgba(120,130,150,0.35)';
    ctx.beginPath(); ctx.ellipse(lx, y, 6, 8, 0, 0, Math.PI * 2); ctx.fill();
    if (lit) {
      ctx.fillStyle = 'rgba(255,183,3,0.22)';
      ctx.beginPath(); ctx.ellipse(lx, y, 11, 13, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function button(ctx, r, label, sub, enabled, hover) {
  ctx.save();
  if (!enabled) ctx.globalAlpha = 0.45;
  const g = ctx.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
  g.addColorStop(0, hover ? '#ffcf5c' : '#ffb703');
  g.addColorStop(1, '#e07b1f');
  ctx.fillStyle = g;
  rr(ctx, r.x, r.y, r.w, r.h, 14); ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#7a4a00';
  rr(ctx, r.x, r.y, r.w, r.h, 14); ctx.stroke();
  text(ctx, label, r.x + r.w / 2, r.y + r.h / 2 - (sub ? 9 : 0), 21, '#3a2400', 'center', '900');
  if (sub) text(ctx, sub, r.x + r.w / 2, r.y + r.h / 2 + 15, 12.5, '#5c3a00', 'center', '700');
  ctx.restore();
}

export function drawTitle(ctx, ui, t) {
  drawBackdrop(ctx, t);
  text(ctx, '🏮  L A N T E R N F A L L  🏮', W / 2, 92, 64, '#ffd166', 'center', '900');
  text(ctx, 'Duels of the Drowned Court — a card game of tide, wax and telegraphed intent', W / 2, 142, 21, '#cfe6ff', 'center', '600');
  // how to play panel
  ctx.fillStyle = 'rgba(8,18,38,0.82)';
  rr(ctx, 250, 172, 780, 218, 18); ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(217,164,65,0.7)';
  rr(ctx, 250, 172, 780, 218, 18); ctx.stroke();
  const lines = [
    'Play cards into 3 channels with wax (🕯). At clash, opposed cards trade ⚔ power;',
    'unopposed cards burn the rival\u2019s lanterns (🏮 life). First to snuff every lantern wins.',
    'The tide favours one suit each round: Ember 🔥 · Wave 💧 · Moon 🌙 · Stag 🦌 strike +2.',
    'Your rival telegraphs its next card and lane — answer it, race it, or burn a card for wax.',
    'Abilities combine: Splash, Pierce, Swift, Snuff, Kindle, Mend. Keys 1–7 pick a card,',
    'Q / W / E choose a channel, Enter ends the turn, B burns the picked card, M mutes.',
  ];
  lines.forEach((line, i) => text(ctx, line, W / 2, 204 + i * 30, 18.5, '#eaf3ff', 'center', '600'));
  text(ctx, 'Choose your rival — beat all three to take the river:', W / 2, 414, 19, '#ffd166', 'center', '800');
  RIVALS.forEach((rival, i) => {
    const r = rivalRect(i);
    const chosen = ui.rivalIndex === i;
    ctx.fillStyle = chosen ? 'rgba(46,32,8,0.92)' : 'rgba(8,18,38,0.85)';
    rr(ctx, r.x, r.y, r.w, r.h, 16); ctx.fill();
    ctx.lineWidth = chosen ? 4 : 2;
    ctx.strokeStyle = chosen ? '#ffd166' : rival.hue;
    rr(ctx, r.x, r.y, r.w, r.h, 16); ctx.stroke();
    text(ctx, ['♟', '♜', '♛'][i], r.x + r.w / 2, r.y + 40, 40, rival.hue, 'center');
    text(ctx, rival.name, r.x + r.w / 2, r.y + 82, 23, '#fff3d6', 'center', '900');
    text(ctx, rival.title, r.x + r.w / 2, r.y + 110, 15, '#bcd6f5', 'center', '600');
    wrap(ctx, rival.blurb, r.x + r.w / 2, r.y + 140, r.w - 36, 14.5, '#eaf3ff', 19);
    text(ctx, `🏮 ${rival.life} lanterns`, r.x + r.w / 2, r.y + r.h - 20, 15, '#ffd166', 'center', '800');
    if (ui.cleared && ui.cleared[i]) text(ctx, '✓ beaten', r.x + r.w - 52, r.y + 24, 15, '#9dff9d', 'center', '900');
  });
  button(ctx, START_BUTTON, '▶  Begin the duel', 'or press Enter', true, ui.hover === 'start');
}

export function drawMatch(ctx, state, ui, t) {
  drawBackdrop(ctx, t);
  const { you, foe } = state;
  // left rail: tide, round, wax, log, buttons
  ctx.fillStyle = 'rgba(8,18,38,0.78)';
  rr(ctx, 12, 12, 196, 776, 18); ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(217,164,65,0.55)';
  rr(ctx, 12, 12, 196, 776, 18); ctx.stroke();
  text(ctx, 'LANTERNFALL', 110, 40, 19, '#ffd166', 'center', '900');
  text(ctx, `Round ${state.round}`, 110, 70, 17, '#cfe6ff', 'center', '800');
  const tide = SUITS[state.tide];
  text(ctx, 'TIDE FAVOURS', 110, 104, 12.5, '#8fb6dd', 'center', '800', 'Arial, sans-serif');
  drawSuitShape(ctx, state.tide, 110, 140, 24, tide.color);
  text(ctx, `${tide.name} +2 ⚔`, 110, 178, 18, tide.pale, 'center', '900');
  // next tide hint
  const keys = Object.keys(SUITS);
  const nextTide = keys[(keys.indexOf(state.tide) + 1) % keys.length];
  text(ctx, `next: ${SUITS[nextTide].name}`, 110, 202, 13, '#8fb6dd', 'center', '600');
  text(ctx, 'YOUR WAX 🕯', 110, 238, 12.5, '#8fb6dd', 'center', '800', 'Arial, sans-serif');
  for (let i = 0; i < you.waxMax; i++) {
    ctx.fillStyle = i < you.wax ? '#ffb703' : 'rgba(120,130,150,0.35)';
    ctx.beginPath(); ctx.arc(48 + i * 18, 264, 7, 0, Math.PI * 2); ctx.fill();
  }
  text(ctx, `${you.wax} / ${you.waxMax}`, 110, 288, 15, '#ffe9b8', 'center', '800');
  text(ctx, `Deck ${you.deck.length} · Hand ${you.hand.length}`, 110, 316, 13.5, '#bcd6f5', 'center', '600');
  text(ctx, `Rival deck ${foe.deck.length}`, 110, 338, 13.5, '#bcd6f5', 'center', '600');
  // log
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  rr(ctx, 22, 356, 176, 276, 12); ctx.fill();
  const logLines = state.log.slice(-9);
  logLines.forEach((line, i) => {
    wrap(ctx, line, 110, 376 + i * 29, 164, 11.5, i === logLines.length - 1 ? '#fff3d6' : '#9fc0e4', 14);
  });
  button(ctx, END_BUTTON, 'End turn ⏎', 'lanes clash', state.phase === 'player', ui.hover === 'end');
  button(ctx, BURN_BUTTON, '🔥 Burn card', 'picked card → +1 wax', state.selected >= 0 && state.phase === 'player', ui.hover === 'burn');

  // rival strip: name, lanterns, hand backs, intent
  text(ctx, `${state.rival.name}`, 232, 34, 24, '#fff3d6', 'left', '900');
  text(ctx, state.rival.title, 232, 62, 14, '#bcd6f5', 'left', '600');
  text(ctx, `🏮 ${foe.life}`, 232, 90, 20, '#ffd166', 'left', '900');
  lanternRow(ctx, 300, 90, foe.life, foe.maxLife);
  const foeHand = foe.hand.length;
  for (let i = 0; i < foeHand; i++) {
    drawCardBack(ctx, 700 + i * 46 - foeHand * 23, 14, 62, 88);
  }
  text(ctx, `rival hand · ${foeHand}`, 700, 112, 12.5, '#8fb6dd', 'center', '700');
  if (state.intent) {
    ctx.fillStyle = 'rgba(40,8,20,0.72)';
    rr(ctx, 1058, 6, 150, 176, 14); ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,143,163,0.8)';
    rr(ctx, 1058, 6, 150, 176, 14); ctx.stroke();
    text(ctx, 'TELEGRAPHED INTENT', 1133, 20, 11.5, '#ff8fa3', 'center', '900', 'Arial, sans-serif');
    drawCard(ctx, state.intent.card, 1083, 32, 100, 140, { strike: state.intent.card.power + (state.intent.card.suit === state.tide ? 2 : 0) });
    // arrow down to the threatened lane
    const lr = laneRect(state.intent.lane, 'foe');
    ctx.strokeStyle = '#ff8fa3'; ctx.lineWidth = 4; ctx.setLineDash([8, 7]);
    ctx.beginPath();
    ctx.moveTo(1128, 182);
    ctx.quadraticCurveTo(1128, 240, lr.x + lr.w / 2, lr.y + 24);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ff8fa3';
    ctx.beginPath();
    ctx.moveTo(lr.x + lr.w / 2 - 10, lr.y + 18);
    ctx.lineTo(lr.x + lr.w / 2 + 10, lr.y + 18);
    ctx.lineTo(lr.x + lr.w / 2, lr.y + 36);
    ctx.closePath(); ctx.fill();
  }

  // lanes
  LANES.forEach((lane, i) => {
    const fr = laneRect(i, 'foe');
    const yr = laneRect(i, 'you');
    const threatened = state.intent && state.intent.lane === i;
    const canDrop = state.selected >= 0 && !you.lanes[i] && state.phase === 'player';
    for (const [r, side] of [[fr, 'foe'], [yr, 'you']]) {
      ctx.fillStyle = side === 'foe' ? 'rgba(120,30,50,0.20)' : 'rgba(20,90,60,0.20)';
      rr(ctx, r.x, r.y, r.w, r.h, 16); ctx.fill();
      ctx.lineWidth = canDrop && side === 'you' ? 4 : 2;
      ctx.strokeStyle = canDrop && side === 'you' ? '#ffd166'
        : threatened && side === 'foe' ? 'rgba(255,143,163,0.9)' : 'rgba(160,190,230,0.35)';
      if (!state[side].lanes[i]) ctx.setLineDash([7, 7]);
      rr(ctx, r.x, r.y, r.w, r.h, 16); ctx.stroke();
      ctx.setLineDash([]);
    }
    text(ctx, `${lane.name}  [${lane.key}]`, fr.x + fr.w / 2, 336, 15, '#cfe6ff', 'center', '800');
    const mine = you.lanes[i], theirs = foe.lanes[i];
    if (theirs) drawCard(ctx, theirs, fr.x + 56, fr.y + 8, 140, 180,
      { strike: strikePower(state, theirs), tideGlow: theirs.suit === state.tide });
    else text(ctx, 'empty water', fr.x + fr.w / 2, fr.y + fr.h / 2, 15, 'rgba(180,205,240,0.55)', 'center', '600');
    if (mine) drawCard(ctx, mine, yr.x + 56, yr.y + 8, 140, 180,
      { strike: strikePower(state, mine), tideGlow: mine.suit === state.tide });
    else text(ctx, canDrop ? '▼ play here ▼' : 'empty water', yr.x + yr.w / 2, yr.y + yr.h / 2, 16,
      canDrop ? '#ffd166' : 'rgba(180,205,240,0.55)', 'center', '800');
    if (mine && theirs) text(ctx, '⚔', fr.x + fr.w / 2, 336, 1, 'rgba(0,0,0,0)', 'center');
  });

  // player strip (kept left of the hand so nothing hides behind cards)
  text(ctx, 'You — Keeper', 232, 578, 20, '#fff3d6', 'left', '900');
  text(ctx, `🏮 ${you.life}`, 232, 606, 20, '#ffd166', 'left', '900');
  lanternRow(ctx, 300, 606, you.life, you.maxLife);
  if (state.intent) {
    wrap(ctx, `Intent: ${state.intent.card.name} → ${LANES[state.intent.lane].name}. Answer, race, or burn.`,
      322, 648, 196, 14.5, '#ffb3c1', 19);
  } else {
    text(ctx, intentLine(state), 232, 648, 14, '#ffb3c1', 'left', '700');
  }
  wrap(ctx, 'Click a card, then a channel. Keys 1–7 + Q/W/E · B burns · Enter ends turn.',
    322, 716, 196, 13, '#9fc0e4', 17);
  drawCardBack(ctx, 1168, 600, 84, 118);
  text(ctx, `deck ${you.deck.length}`, 1210, 734, 13, '#8fb6dd', 'center', '700');

  // hand (the picked card draws last, on top of its neighbours)
  const handOrder = you.hand.map((_, i) => i)
    .sort((a, b) => (a === state.selected ? 1 : 0) - (b === state.selected ? 1 : 0));
  for (const i of handOrder) {
    const card = you.hand[i];
    const r = handCardRect(i, you.hand.length);
    const affordable = card.cost <= you.wax && state.phase === 'player';
    const hovered = ui.hoverHand === i;
    drawCard(ctx, card, r.x, r.y, r.w, r.h, {
      lift: state.selected === i ? 30 : hovered ? 16 : 0,
      selected: state.selected === i,
      dim: !affordable,
      tideGlow: card.suit === state.tide,
      strike: card.power + (card.suit === state.tide ? 2 : 0),
    });
    text(ctx, String(i + 1), r.x + r.w / 2, r.y + r.h + 12 - (state.selected === i ? 30 : hovered ? 16 : 0),
      13, '#8fb6dd', 'center', '800', 'Arial, sans-serif');
  }

  // fx
  for (const s of sparks) {
    ctx.fillStyle = `rgba(255,${170 + Math.floor(60 * (1 - s.t / s.life))},70,${1 - s.t / s.life})`;
    ctx.beginPath(); ctx.arc(s.x, s.y, 3, 0, Math.PI * 2); ctx.fill();
  }
  for (const f of floaters) {
    ctx.globalAlpha = Math.max(0, 1 - f.t / 1.3);
    text(ctx, f.text, f.x, f.y, 34, f.color, 'center', '900', 'Arial, sans-serif');
    ctx.globalAlpha = 1;
  }

  if (state.phase === 'won' || state.phase === 'lost') drawEndOverlay(ctx, state, ui, t);
}

export function drawEndOverlay(ctx, state, ui, t) {
  const won = state.phase === 'won';
  ctx.fillStyle = 'rgba(4,8,20,0.72)';
  ctx.fillRect(0, 0, W, H);
  // celebratory / guttering lanterns, scattered like the river's own
  for (let i = 0; i < 22; i++) {
    const lx = ((i * 337 + 90) % (W - 80)) + 40;
    const ly = won ? ((i * 149 + t * 38) % H) : 90 + ((i * 211) % 600);
    ctx.fillStyle = won ? 'rgba(255,190,90,0.9)' : 'rgba(140,150,170,0.45)';
    ctx.beginPath(); ctx.ellipse(lx, ly, 6, 8, 0, 0, Math.PI * 2); ctx.fill();
    if (won) {
      ctx.fillStyle = 'rgba(255,190,90,0.16)';
      ctx.beginPath(); ctx.ellipse(lx, ly, 14, 18, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  text(ctx, won ? '🏮 VICTORY 🏮' : '🌑 DEFEAT 🌑', W / 2, 250, 76, won ? '#ffd166' : '#a8b8d8', 'center', '900');
  const line = won
    ? (state.rivalIndex >= RIVALS.length - 1
        ? 'The Drowned King bows. Every lantern on the river is yours.'
        : `${state.rival.name}'s lanterns are out. The next rival is already rowing closer…`)
    : `${state.rival.name} keeps the crossing. Your lanterns gutter, but the tide will turn.`;
  wrap(ctx, line, W / 2, 330, 820, 23, '#eaf3ff', 30);
  const stats = `Rounds ${state.round} · Cards played ${state.you.played} · Your lanterns ${Math.max(0, state.you.life)} · Rival lanterns ${Math.max(0, state.foe.life)}`;
  text(ctx, stats, W / 2, 420, 19, '#bcd6f5', 'center', '700');
  text(ctx, won ? `Score: ${Math.max(0, state.you.life) * 100 + Math.max(0, 30 - state.round) * 25} — lanterns kept + speed`
                : 'Tip: answer the telegraphed intent, and burn dead cards for wax instead of passing.',
       W / 2, 458, 17, '#ffd166', 'center', '700');
  const label = won
    ? (state.rivalIndex >= RIVALS.length - 1 ? '▶  Play again' : '▶  Next rival')
    : '↻  Retry this rival';
  button(ctx, AGAIN_BUTTON, label, 'or press Enter · Esc for title', true, ui.hover === 'again');
}
