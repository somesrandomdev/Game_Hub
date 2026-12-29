// Ludo Night: the board. Everything around it (the home and lobby screens, the chat, the menu,
// who may join, the connection) is the shared shell's; this file draws the board and turns what
// the server says into rolls, walks and captures.

import { sfx } from '/shared/sound.js';
import { bubble, vibrate, motion } from '/shared/fx.js';
import * as vfx from '/shared/vfx.js';
import { icon } from '/shared/icons.js';
import { $, $$, esc, avatarHtml, store, sleep } from '/shared/util.js';
import { t, has } from './i18n.js';
import { createShell } from '/shared/shell.js';

// ================================================================
// settings, board geometry, state
// ================================================================

const SETTINGS_UI = [
  { key: 'target', hint: true, type: 'select', options: [3, 5, 10, 15, 20, 30].map(n => [n, () => t('opt.points', { n })]) },
  { key: 'pieces', hint: true, type: 'select', options: [2, 3, 4].map(n => [n, () => t('opt.pieces', { n })]) },
  { key: 'quick', hint: true, type: 'bool' },
  { key: 'turnTimer', hint: true, type: 'select', options: [[0, () => t('opt.off')], ...[15, 30, 60].map(n => [n, () => t('opt.seconds', { n })])] },
  { key: 'autoNext', hint: true, type: 'bool' },
];

// Board of 15 × 15 cells. Unrotated: red's yard top left, green top right, yellow bottom
// right, blue bottom left; pieces go clockwise. Every board is then turned so that YOUR yard
// sits bottom left.
const COLORS = ['red', 'green', 'yellow', 'blue'];
const COLOR_HEX = { red: '#e5322d', green: '#2f9e4f', yellow: '#f5b800', blue: '#1f6fd1' };
const PATH = [];
const seg = (x, y, dx, dy, n) => { for (let i = 0; i < n; i++) PATH.push([x + dx * i, y + dy * i]); };
seg(1, 6, 1, 0, 5); seg(6, 5, 0, -1, 6); seg(7, 0, 1, 0, 2); seg(8, 1, 0, 1, 5);
seg(9, 6, 1, 0, 6); seg(14, 7, 0, 1, 2); seg(13, 8, -1, 0, 5); seg(8, 9, 0, 1, 6);
seg(7, 14, -1, 0, 2); seg(6, 13, 0, -1, 5); seg(5, 8, -1, 0, 6); seg(0, 7, 0, -1, 2);
const HOME_COL = [
  [1, 2, 3, 4, 5].map(i => [i, 7]),
  [1, 2, 3, 4, 5].map(i => [7, i]),
  [13, 12, 11, 10, 9].map(i => [i, 7]),
  [13, 12, 11, 10, 9].map(i => [7, i]),
];
const YARD = [[3, 3], [12, 3], [12, 12], [3, 12]];          // centres
const SLOTS = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
const HOME_SPOT = [[6.55, 7.5], [7.5, 6.55], [8.45, 7.5], [7.5, 8.45]];
const STARTS = new Set([0, 13, 26, 39]);
const STARS = new Set([8, 21, 34, 47]);
const HOME = 56;
// a piece caught up in someone else's lane (seat s, square c) is RAID + s * 10 + c
const RAID = 100;
const isRaid = p => p >= RAID;
const NEXT_ROUND_MS = 12000;

// How a walk feels. One square per hop; the server gives a bot about as long before it plays on.
const STEP_MS = 185;
const LAND = .62;            // the share of a hop after which the pawn touches down

const G = {
  room: null,          // the seat the board was drawn for
  gameId: null,
  round: 0,
  lastSeq: 0,
  logEvents: [],       // kept so the log can be redrawn when the language changes
  lastEv: null,        // the latest move at the table on screen: shown while others play
  watch: null,         // the table on screen
  shown: {},           // "player:piece" → progress drawn on screen (pieces walk there)
  walking: Promise.resolve(),
  walkGen: 0,          // bumped to drop queued walks (new round, other table)
  queued: 0,           // walks waiting: when they pile up, pieces hurry
  rolling: false,      // the die is still tumbling
  rollAt: 0,
  dieFace: null,
  dieReady: false,     // the die was waiting for me at the last draw
  scores: new Map(),   // last drawn standings: id → score, for the +points pop
  boardSig: '',
  sig: {},             // what each keyed renderer drew last
  pieces: new Map(),   // "player:piece" → its element
  resultsKey: null,
  resultsView: 'results',
  timerRaf: 0,
  lastTickSec: -1,
};

let sh;   // the shared shell, once createShell() has run
const me = () => sh.me();
const game = () => sh.state?.game;
const now = () => Date.now() + sh.skew;
const watched = () => game()?.tables.find(x => x.id === G.watch) || null;
const seatOf = (tb, id) => tb?.players.find(p => p.id === id);
const colorOf = id => game()?.tables.flatMap(tb => tb.players).find(p => p.id === id)?.color || '';
const hexOf = id => COLOR_HEX[colorOf(id)] || '#ffffff';
// At the table a player is their colour: the avatar takes the colour of their pieces, not their own
// (the light tint of that colour, so the dark initial on it still reads at 4.5:1)
const AVATAR_HEX = { red: '#ff6b6b', green: '#6bcb77', yellow: '#ffd93d', blue: '#6fb0ff' };
const seatAvatar = (id, cls) => {
  const html = avatarHtml(sh.member(id), cls), hex = AVATAR_HEX[colorOf(id)];
  return hex ? html.replace(/--av:[^"]*/, `--av:${hex}`) : html;
};
const range = (a, b) => Array.from({ length: Math.max(0, b - a + 1) }, (_, i) => a + i);
// How a piece travels. A hidden tab shows nothing (pieces just move). With reduced motion
// nothing bounces, spins or flies, but a piece still travels to its square, in a straight line:
// where it went is the point, the bounce is the fun.
const travel = () => (document.hidden ? 'still' : motion.reduced ? 'calm' : 'full');
const fxOn = () => !motion.reduced && !document.hidden;
const rushed = () => G.queued > 3;                        // much waiting: shorter hops

function setText(el, text) { if (el.textContent !== text) el.textContent = text; }

// A button's words and icon, redrawn only when they change.
function setLabel(btn, text, mark = '') {
  const html = `${mark ? icon(mark) : ''}<span>${esc(text)}</span>`;
  if (btn.dataset.label === html) return;
  btn.dataset.label = html;
  btn.innerHTML = html;
}

// ================================================================
// the board: printed once, any size
// ================================================================

// quarter turns (clockwise) that put my seat bottom left
function turnsFor(tb) {
  const mine = seatOf(tb, me());
  return mine ? (3 - mine.seat + 4) % 4 : 0;
}
function rot([x, y], k) {
  for (let i = 0; i < k; i++) [x, y] = [15 - y, x];
  return [x, y];
}
const cellCenter = ([x, y]) => [x + .5, y + .5];

// where a piece is drawn (unrotated board coordinates, cell units, center)
function spot(seat, progress, k) {
  if (progress < 0) { const [cx, cy] = YARD[seat]; const [dx, dy] = SLOTS[k]; return [cx + dx, cy + dy]; }
  if (isRaid(progress)) return cellCenter(HOME_COL[Math.floor((progress - RAID) / 10)][(progress - RAID) % 10 - 1]);
  if (progress <= 50) return cellCenter(PATH[(seat * 13 + progress) % 52]);
  if (progress < HOME) return cellCenter(HOME_COL[seat][progress - 51]);
  return [...HOME_SPOT[seat]];
}

// A five-point star centred on (cx, cy), for the safe squares.
function starPath(cx, cy, R = .2, r = .085) {
  let d = '';
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 ? r : R;
    d += `${i ? 'L' : 'M'}${(cx + Math.cos(a) * rad).toFixed(3)} ${(cy + Math.sin(a) * rad).toFixed(3)}`;
  }
  return `${d}Z`;
}

// The four yards; the corner that meets the board's rounded corner is rounded too
const YARD_PATH = [
  'M6 0H.45Q0 0 0 .45V6H6Z',
  'M9 0H14.55Q15 0 15 .45V6H9Z',
  'M15 9V14.55Q15 15 14.55 15H9V9Z',
  'M0 9V14.55Q0 15 .45 15H6V9Z',
];
// home: four triangles in the middle
const TRI = [
  ['red', '6,6 7.5,7.5 6,9'], ['green', '6,6 9,6 7.5,7.5'],
  ['yellow', '9,6 9,9 7.5,7.5'], ['blue', '6,9 7.5,7.5 9,9'],
];

function boardArt(tb) {
  const taken = new Set(tb.players.map(p => p.seat));
  const parts = ['<rect class="b-frame" x=".05" y=".05" width="14.9" height="14.9" rx=".45"/>'];
  for (let s = 0; s < 4; s++) {
    const [cx, cy] = YARD[s];
    parts.push(`<g class="yard ${COLORS[s]}${taken.has(s) ? '' : ' empty'}" data-seat="${s}">
      <path class="yard-bg" d="${YARD_PATH[s]}"/>
      <rect class="yard-in" x="${cx - 2.1}" y="${cy - 2.1}" width="4.2" height="4.2" rx=".4"/>
      ${SLOTS.map(([dx, dy]) => `<circle class="slot" cx="${cx + dx}" cy="${cy + dy}" r=".46"/>`).join('')}
      <rect class="yard-ring" x="${cx - 2.6}" y="${cy - 2.6}" width="5.2" height="5.2" rx=".3"/>
      <rect class="yard-ring-in" x="${cx - 2.6}" y="${cy - 2.6}" width="5.2" height="5.2" rx=".3"/>
    </g>`);
  }
  // the track: coloured start squares with a chevron the way the pieces go, stars where they are safe
  PATH.forEach(([x, y], i) => {
    const seat = STARTS.has(i) ? i / 13 : -1;
    if (seat >= 0) parts.push(`<rect class="cell start ${COLORS[seat]}" x="${x}" y="${y}" width="1" height="1"/>`);
    if (STARS.has(i)) parts.push(`<path class="star" d="${starPath(x + .5, y + .5)}"/>`);
    if (seat >= 0) {
      const [nx, ny] = PATH[(i + 1) % 52];
      const deg = nx > x ? 0 : nx < x ? 180 : ny > y ? 90 : -90;
      parts.push(`<path class="go" d="M-.19 -.17L.03 0-.19 .17" transform="translate(${x + .5} ${y + .5}) rotate(${deg})"/>`);
    }
  });
  // the coloured lanes to the middle, one per seat
  parts.push(HOME_COL.map((cells, s) => cells.map(([x, y]) => `<rect class="cell lane ${COLORS[s]}" x="${x}" y="${y}" width="1" height="1"/>`).join('')).join(''));
  // the grid: every square's top and left edge, and the rim of the cross
  const cells = [...PATH, ...HOME_COL.flat()];
  const onTrack = new Set(cells.map(([x, y]) => `${x},${y}`));
  let d = '';
  for (const [x, y] of cells) {
    d += `M${x} ${y}h1M${x} ${y}v1`;
    if (!onTrack.has(`${x},${y + 1}`)) d += `M${x} ${y + 1}h1`;
    if (!onTrack.has(`${x + 1},${y}`)) d += `M${x + 1} ${y}v1`;
  }
  parts.push(`<path class="grid" d="${d}"/>`);
  parts.push(`<g class="home">${TRI.map(([cls, pts]) => `<polygon class="tri ${cls}" points="${pts}"/>`).join('')}<circle class="home-dot" cx="7.5" cy="7.5" r=".16"/></g>`);
  return `<g transform="rotate(${turnsFor(tb) * 90} 7.5 7.5)">${parts.join('')}</g>`;
}

function buildBoard(tb) {
  if (!tb) return;
  const sig = `${tb.id}|${turnsFor(tb)}|${tb.players.map(p => p.seat).join(',')}`;
  if (sig === G.boardSig) return;
  G.boardSig = sig;
  $('#board-art').innerHTML = boardArt(tb);
  // whose corner is whose: a chip at the bottom of each yard, always the right way up
  const box = $('#yards');
  box.innerHTML = '';
  const k = turnsFor(tb);
  for (const p of tb.players) {
    const [cx, cy] = rot(YARD[p.seat], k);
    const el = document.createElement('div');
    el.className = `yard-name${p.id === me() ? ' me' : ''}`;
    el.dataset.pid = p.id;
    el.style.transform = `translate(calc(var(--u) * ${cx}), calc(var(--u) * ${cy + 2.12}))`;
    delete el.dataset.html;
    box.appendChild(el);
  }
  renderYards(tb);
}

function renderYards(tb) {
  const playing = game()?.phase === 'play' && !tb.done;
  const cur = seatOf(tb, tb.current)?.seat;
  for (const y of $$('#board-art .yard')) y.classList.toggle('turn', playing && Number(y.dataset.seat) === cur);
  for (const el of $$('#yards .yard-name')) {
    const p = seatOf(tb, el.dataset.pid);
    if (!p) continue;
    el.classList.toggle('turn', playing && p.seat === cur);
    const html = `${seatAvatar(p.id)}<span>${esc(sh.nameOf(p.id))}</span>${p.finished ? icon('check') : ''}`;
    if (el.dataset.html !== html) { el.dataset.html = html; el.innerHTML = html; }
  }
}

// ================================================================
// pieces
// ================================================================

// A sculpted pawn in a 24 × 32 box: glossy dome depth, soft lower shade, specular rim and shine.
const PAWN = '<path class="pawn-base" d="M12 2.2A5.2 5.2 0 0 1 15.07 11.6H16A1.4 1.4 0 0 1 17.4 13 1.4 1.4 0 0 1 16 14.4H15.1C14.9 17.4 16.2 20.6 17.7 23.4 18.4 24.7 18.5 25.7 18.6 26.6H19.2Q20.8 26.6 20.8 28.2V28.8Q20.8 30.4 19.2 30.4H4.8Q3.2 30.4 3.2 28.8V28.2Q3.2 26.6 4.8 26.6H5.4C5.5 25.7 5.6 24.7 6.3 23.4 7.8 20.6 9.1 17.4 8.9 14.4H8A1.4 1.4 0 0 1 6.6 13 1.4 1.4 0 0 1 8 11.6H8.93A5.2 5.2 0 0 1 12 2.2Z"/>'
  + '<path class="pawn-shade" d="M12.2 2.25A5.2 5.2 0 0 1 15.07 11.6H16A1.4 1.4 0 0 1 17.4 13 1.4 1.4 0 0 1 16 14.4H15.1C14.9 17.4 16.2 20.6 17.7 23.4 18.4 24.7 18.5 25.7 18.6 26.6H19.2Q20.8 26.6 20.8 28.2V28.8Q20.8 30.4 19.2 30.4H12.2C13.6 28.4 14 25.2 13.4 21.8 12.8 18.3 12.6 15.2 13.2 12.5 14.8 10.6 15 6 12.2 2.25Z"/>'
  + '<path class="pawn-rim" d="M8.6 14.4C8.9 17.6 7.7 20.8 6.4 23.5 5.8 24.8 5.6 25.7 5.5 26.6H7.2C7.4 25.4 7.8 24.2 8.5 22.6 9.5 20.1 10.2 17.3 10.1 14.4Z"/>'
  + '<ellipse class="shine" cx="9.8" cy="5.5" rx="2.05" ry="1.25" transform="rotate(-32 9.8 5.5)"/>'
  + '<circle class="shine-dot" cx="11.8" cy="8.2" r=".7"/>';
const pawnSvg = cls => `<svg class="pawn${cls ? ` ${cls}` : ''}" viewBox="0 0 24 32" aria-hidden="true">${PAWN}</svg>`;

const unit = () => $('#board').clientWidth / 15;   // pixels per square

function pieceEl(id, k, color) {
  const key = `${id}:${k}`;
  let el = G.pieces.get(key);
  if (!el) {
    el = document.createElement('button');
    el.type = 'button';
    el.className = `piece ${color}`;
    el.dataset.piece = key;
    el.dataset.k = k;
    el.innerHTML = `<i class="p-shadow" aria-hidden="true"></i>${pawnSvg('p-body')}`;
    G.pieces.set(key, el);
    $('#pieces').appendChild(el);
  }
  return el;
}

// Several pieces on one square fan out, each a little smaller, so every one stays visible
const FAN = [
  [[0, 0, 1]],
  [[-.2, .03, .82], [.2, -.03, .82]],
  [[-.22, .1, .72], [.22, .1, .72], [0, -.16, .72]],
  [[-.2, -.12, .66], [.2, -.12, .66], [-.2, .18, .66], [.2, .18, .66]],
];

// Where every piece of the table on screen is drawn (rotated board coordinates, cell units)
function layout() {
  const tb = watched();
  const k = turnsFor(tb);
  const groups = new Map();
  for (const p of tb.players) {
    p.pieces.forEach((real, i) => {
      const key = `${p.id}:${i}`;
      const prog = G.shown[key] ?? real;
      const [x, y] = rot(spot(p.seat, prog, i), k);
      const cell = `${x.toFixed(2)}|${y.toFixed(2)}`;
      if (!groups.has(cell)) groups.set(cell, []);
      groups.get(cell).push({ key, x, y, home: prog === HOME });
    });
  }
  const out = new Map();
  for (const list of groups.values()) {
    const fan = FAN[Math.min(list.length, 4) - 1];
    list.forEach((o, n) => {
      const [dx, dy, sc] = fan[n % fan.length];
      out.set(o.key, { x: o.x + dx, y: o.y + dy, k: sc * (o.home ? .78 : 1) });
    });
  }
  return out;
}

// Put a piece on its square. A piece nudged aside for another one slides there; the walker
// itself jumps, because its pawn is what makes the hop.
function put(el, x, y, slide = true) {
  const was = el.dataset.at;
  const to = `${x.toFixed(3)},${y.toFixed(3)}`;
  if (was === to) return;
  el.dataset.at = to;
  // Position in board units (--u) so resizing or rotating the screen keeps every pawn on its square.
  el.style.transform = `translate(calc(var(--u) * ${x.toFixed(3)}), calc(var(--u) * ${y.toFixed(3)}))`;
  if (slide && was && !document.hidden) {
    const u = unit();
    const px = (a, b) => `translate(${(a * u).toFixed(2)}px, ${(b * u).toFixed(2)}px)`;
    const [ox, oy] = was.split(',').map(Number);
    el.animate([{ transform: px(ox, oy) }, { transform: px(x, y) }], { duration: 150, easing: 'ease-out' });
  }
}

// A piece's box is centred on its square; its shadow (and so the pawn's feet) sit lower.
function groundPoint(el) {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height * .91 };
}

function placePieces({ walker = '' } = {}) {
  const g = game();
  const tb = watched();
  if (!g || !tb) return;
  const mine = tb.id === g.myTable;
  const moves = mine && !G.rolling ? g.canMove : [];
  const raids = mine && !G.rolling ? g.canRaid || [] : [];
  const live = new Set();
  for (const [key, at] of layout()) {
    live.add(key);
    const [id, idx] = key.split(':');
    const p = seatOf(tb, id);
    const i = Number(idx);
    const el = pieceEl(id, i, p.color);
    el.style.setProperty('--k', at.k.toFixed(2));
    put(el, at.x, at.y, key !== walker);
    // an opponent I can catch in its lane: tap it to raid
    const raid = raids.find(r => r.victim === id && r.victimPiece === i) || null;
    const can = id === me() && (moves.includes(i) || raids.some(r => r.piece === i));
    el.classList.toggle('movable', can);
    el.classList.toggle('target', Boolean(raid));
    el.classList.toggle('mine', id === me());
    el.classList.toggle('home', (G.shown[key] ?? p.pieces[i]) === HOME);
    if (raid) el.dataset.raid = raid.piece; else delete el.dataset.raid;
    el.disabled = !can && !raid;
    const label = (id === me() ? t('piece.you', { n: i + 1 }) : t('piece.theirs', { n: i + 1, name: sh.nameOf(id, false) }))
      + (raid ? t('piece.raid') : can ? t('piece.move') : '')
      + ((G.shown[key] ?? p.pieces[i]) === HOME ? t('piece.home') : '');
    if (el.getAttribute('aria-label') !== label) el.setAttribute('aria-label', label);
  }
  for (const [key, el] of G.pieces) if (!live.has(key)) { el.remove(); G.pieces.delete(key); }
  renderYards(tb);
}

// After the walks: everyone stands where the server says they do
function syncPieces() {
  const tb = watched();
  if (tb) {
    for (const p of tb.players) p.pieces.forEach((real, i) => { G.shown[`${p.id}:${i}`] = real; });
    setDie(String(tb.die || 0));
  }
  G.rolling = false;
  placePieces();
}

// ================================================================
// the walk: hops, leaps and flights
// ================================================================

// Reduced motion: the same journey in a straight line. A long one (out of the yard, back to it)
// fades the piece out on the way instead of carrying it across the board.
function slide(el, dx, dy, ms, fade = false) {
  const body = el.lastElementChild;
  const shadow = el.firstElementChild;
  const from = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
  const opts = { duration: ms, easing: 'linear' };
  if (!fade) return Promise.all([
    body.animate([{ transform: from }, { transform: 'none' }], opts).finished,
    shadow.animate([{ transform: from }, { transform: 'none' }], opts).finished,
  ]).catch(() => {});
  const fadeOut = { transform: `translate(${(dx * .55).toFixed(1)}px, ${(dy * .55).toFixed(1)}px)`, opacity: 0, offset: .45 };
  const fadeIn = { transform: 'none', opacity: 0, offset: .5 };
  return Promise.all([
    body.animate([{ transform: from, opacity: 1 }, fadeOut, fadeIn, { transform: 'none', opacity: 1 }], opts).finished,
    shadow.animate([{ transform: from, opacity: .3 }, { ...fadeOut, opacity: 0 }, { ...fadeIn, opacity: 0 }, { transform: 'none', opacity: .3 }], opts).finished,
  ]).catch(() => {});
}

// One hop: the pawn leaves its square, lands on the next with a squash, and springs back.
// Its shadow stays on the ground, shrinking while the pawn is in the air.
function hopAnim(el, dx, dy, lift, ms) {
  const body = el.lastElementChild;
  const shadow = el.firstElementChild;
  const frames = [];
  const shade = [];
  const N = 6;
  for (let i = 0; i <= N; i++) {
    const p = i / N;
    const up = Math.sin(Math.PI * p);
    frames.push({
      transform: `translate(${(dx * (1 - p)).toFixed(1)}px, ${(dy * (1 - p) - up * lift).toFixed(1)}px) scale(${(1 + .1 * up).toFixed(3)}, ${(1 + .16 * up).toFixed(3)})`,
      offset: (p * LAND).toFixed(3), easing: 'linear',
    });
    shade.push({
      transform: `translate(${(dx * (1 - p)).toFixed(1)}px, ${(dy * (1 - p)).toFixed(1)}px) scale(${(1 - .4 * up).toFixed(3)})`,
      opacity: (.3 - .16 * up).toFixed(3), offset: (p * LAND).toFixed(3), easing: 'linear',
    });
  }
  frames.push({ transform: 'translate(0, 0) scale(1.18, .78)', offset: LAND + .1, easing: 'ease-out' });
  frames.push({ transform: 'translate(0, 0) scale(.95, 1.06)', offset: LAND + .24, easing: 'ease-in-out' });
  frames.push({ transform: 'none', offset: 1 });
  shade.push({ transform: 'scale(1.2)', opacity: '.36', offset: LAND + .1 });
  shade.push({ transform: 'none', opacity: '.3', offset: 1 });
  const opts = { duration: ms, easing: 'linear' };
  return Promise.all([body.animate(frames, opts).finished, shadow.animate(shade, opts).finished]).catch(() => {});
}

// Sent flying back to its yard: a long, high arc with a tumble, landing hard.
function flight(el, dx, dy, lift, ms) {
  const body = el.lastElementChild;
  const shadow = el.firstElementChild;
  const frames = [];
  const shade = [];
  const N = 8;
  for (let i = 0; i <= N; i++) {
    const p = i / N;
    const up = Math.sin(Math.PI * p);
    frames.push({
      transform: `translate(${(dx * (1 - p)).toFixed(1)}px, ${(dy * (1 - p) - up * lift).toFixed(1)}px) rotate(${(-300 * p).toFixed(0)}deg) scale(${(1 + .35 * up).toFixed(3)})`,
      offset: (p * .84).toFixed(3), easing: 'linear',
    });
    shade.push({
      transform: `translate(${(dx * (1 - p)).toFixed(1)}px, ${(dy * (1 - p)).toFixed(1)}px) scale(${(1 - .7 * up).toFixed(3)})`,
      opacity: (.3 - .22 * up).toFixed(3), offset: (p * .84).toFixed(3), easing: 'linear',
    });
  }
  frames.push({ transform: 'translate(0, 0) rotate(-300deg) scale(1.35, .65)', offset: .9, easing: 'ease-out' });
  frames.push({ transform: 'none', offset: 1 });
  shade.push({ transform: 'scale(1.35)', opacity: '.4', offset: .9 });
  shade.push({ transform: 'none', opacity: '.3', offset: 1 });
  const opts = { duration: ms, easing: 'linear' };
  return Promise.all([body.animate(frames, opts).finished, shadow.animate(shade, opts).finished]).catch(() => {});
}

// The square a piece lands on after a leap: a ring of dust in its colour
function thud(el, color) {
  if (!el || !fxOn()) return;
  const at = groundPoint(el);
  vfx.shockwave(at.x, at.y, color, { from: 3, to: unit() * 1.3, width: 4, life: .4, alpha: .75 });
}

// Move one piece to a progress it can reach in one hop. Resolves once it has landed.
async function hopTo(key, progress, { ms = STEP_MS, lift = .5, land = null } = {}) {
  const el = G.pieces.get(key);
  const before = layout().get(key);
  G.shown[key] = progress;
  const after = layout().get(key);
  if (!el || !before || !after || !el.isConnected) return;
  const u = unit();
  const dx = (before.x - after.x) * u;
  const dy = (before.y - after.y) * u;
  placePieces({ walker: key });
  const how = travel();
  if (how === 'still') { land?.(); return; }
  el.classList.add('walking');
  const calm = how === 'calm';
  const touch = setTimeout(() => land?.(), calm ? 135 : ms * LAND);
  if (calm) await slide(el, dx, dy, 150);
  else await hopAnim(el, dx, dy, u * lift, ms);
  clearTimeout(touch);
  el.classList.remove('walking');
}

// A new round: the pieces drop into their yards one after the other
function dealIn() {
  if (document.hidden) return;
  const calm = motion.reduced;
  const u = unit();
  [...G.pieces.values()].forEach((el, i) => {
    const delay = calm ? i * 20 : 250 + i * 45;
    const frames = calm
      ? [{ opacity: 0 }, { opacity: 1 }]
      : [{ transform: `translateY(${(-u * 1.7).toFixed(1)}px)`, opacity: 0 }, { opacity: 1, offset: .3 }, { transform: 'translateY(0) scale(1.15, .8)', offset: .82 }, { transform: 'none' }];
    el.lastElementChild.animate(frames, { duration: calm ? 260 : 440, delay, easing: 'ease-out', fill: 'backwards' }).finished.catch(() => {});
    el.firstElementChild.animate([{ opacity: 0 }, { opacity: .3 }], { duration: calm ? 200 : 280, delay, fill: 'backwards' }).finished.catch(() => {});
  });
}

// ================================================================
// what happens at the table on screen, one thing after the other
// ================================================================
// Rolls, walks and captures are queued so they play in order, even when several events
// arrive at once. A new round or another table drops whatever is queued.

function resetQueue() {
  G.walkGen++;
  G.queued = 0;
  G.walking = Promise.resolve();
  G.rolling = false;
}

function queue(fn) {
  const gen = G.walkGen;
  G.queued++;
  G.walking = G.walking.then(async () => {
    G.queued--;
    if (gen !== G.walkGen) return;
    try { await fn(gen); } catch (err) { console.warn(err); }
  });
  return G.walking;
}

function play(events, tb) {
  for (const ev of events) {
    // other tables play now; tournament-wide events (game over) after this table's moves
    if (ev.table != null && ev.table !== tb.id) { animateEvent(ev, tb); continue; }
    if (ev.type === 'move') queue(() => walkMove(ev));
    else if (ev.type === 'capture') queue(() => showCapture(ev));
    else if (ev.type === 'roll') {
      G.rolling = true;   // no movable pieces until the die shows its value
      queue(gen => rollDie(ev.value, gen));
    } else queue(() => animateEvent(ev, tb));
  }
  queue(() => { syncPieces(); renderControl(); });
}

async function walkMove(ev) {
  const key = `${ev.player}:${ev.piece}`;
  const quick = rushed();
  if (ev.from === -1) {
    // out of the yard: one big jump onto the start square
    sfx.out();
    const color = hexOf(ev.player);
    await hopTo(key, ev.to, { ms: quick ? 220 : 520, lift: 1.5, land: () => { thud(G.pieces.get(key), color); sfx.land(); } });
    if (ev.player === me()) vibrate(25);
    return;
  }
  const steps = ev.path || range(ev.from + 1, ev.to);
  for (const [n, p] of steps.entries()) {
    const last = n === steps.length - 1;
    await hopTo(key, p, { ms: (quick ? 120 : STEP_MS) + (last ? 45 : 0), lift: last ? .66 : .52, land: () => sfx.step(last) });
  }
}

async function showCapture(ev) {
  const key = `${ev.victim}:${ev.piece}`;
  const el = G.pieces.get(key);
  const mine = ev.victim === me();
  const from = layout().get(key);
  if (!el || !from) return;
  sfx.capture();
  vibrate(mine ? [80, 50, 80] : 30);
  if (fxOn()) {
    const at = groundPoint(el);
    const vc = hexOf(ev.victim);
    vfx.shockwave(at.x, at.y, vc, { from: 4, to: unit() * 2.1, width: 5, life: .48, alpha: .85 });
    vfx.shockwave(at.x, at.y, '#ffffff', { from: 2, to: unit() * 1.4, width: 3, life: .36, alpha: .9 });
    vfx.burst(at.x, at.y, [vc, '#ffd23f', '#ffffff'], { n: 22, speed: 6, life: .58 });
    vfx.shake($('#board'), .35);
  }
  sh.bubble(el, t('bubble.captured'), 'bad');
  await sleep(fxOn() ? 170 : 40);
  // flies back to its yard
  G.shown[key] = -1;
  const to = layout().get(key);
  if (!to || !el.isConnected) return;
  const u = unit();
  placePieces({ walker: key });
  if (document.hidden) return;
  el.classList.add('walking');
  if (travel() === 'calm') await slide(el, (from.x - to.x) * u, (from.y - to.y) * u, 340, true);
  else await flight(el, (from.x - to.x) * u, (from.y - to.y) * u, u * 2.2, 720);
  el.classList.remove('walking');
  thud(el, hexOf(ev.victim));
  sfx.land();
}

// ---------------- the die ----------------

const PIPS = { 1: [5], 2: [3, 7], 3: [3, 5, 7], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
const dieFace = n => (PIPS[n] || []).map(k => `<i style="grid-area:${Math.ceil(k / 3)} / ${(k - 1) % 3 + 1}"></i>`).join('');

function setDie(face) {
  G.dieFace = face;
  $('#die').innerHTML = face === 'roll' ? `<span class="die-label">${esc(t('die.roll'))}</span>` : dieFace(Number(face));
}

// Tumbles for half a second, lands with a thud. Resolves once the value shows.
function rollDie(value, gen) {
  const die = $('#die');
  sfx.dice();
  const how = travel();
  if (how === 'still') {
    if (gen === G.walkGen) { setDie(String(value)); G.rolling = false; placePieces(); renderControl(); }
    return;
  }
  if (how === 'calm') die.animate([{ opacity: .4 }, { opacity: 1 }], { duration: 260 });
  else die.animate([
    { transform: 'translateY(0) rotate(0deg) scale(1)', offset: 0, easing: 'cubic-bezier(.4,0,.8,.6)' },
    { transform: 'translateY(-28px) rotate(-18deg) scale(1.1)', offset: .26, easing: 'cubic-bezier(.2,.8,.4,1.3)' },
    { transform: 'translateY(0) rotate(11deg) scale(1.15, .83)', offset: .52, easing: 'ease-out' },
    { transform: 'translateY(-12px) rotate(-7deg) scale(.96, 1.06)', offset: .7, easing: 'cubic-bezier(.4,0,.8,.6)' },
    { transform: 'translateY(0) rotate(3deg) scale(1.08, .9)', offset: .86, easing: 'ease-out' },
    { transform: 'none', offset: 1 },
  ], { duration: 560, easing: 'linear' });
  return new Promise(resolve => {
    let n = 0;
    const spin = setInterval(() => {
      if (gen !== G.walkGen) { clearInterval(spin); resolve(); return; }
      die.innerHTML = dieFace(1 + Math.floor(Math.random() * 6));
      if (++n < 7) return;
      clearInterval(spin);
      setDie(String(value));
      G.rolling = false;
      if (value === 6) {
        sh.bubble(die, t('bubble.six'), 'good', 'on');
        if (fxOn()) {
          replay(die, 'rolled-six');
          const r = die.getBoundingClientRect();
          const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
          const tb = watched();
          const curHex = tb?.current ? hexOf(tb.current) : '#ffcc00';
          const burstColor = curHex === '#ffffff' ? '#ffcc00' : curHex;
          vfx.shockwave(cx, cy, burstColor, { from: 18, to: r.width * 1.45, width: 5, life: .52, alpha: .85 });
          vfx.burst(cx, cy, [burstColor, '#ffd23f', '#ffffff'], { n: 16, speed: 5.5, life: .55 });
        }
      }
      placePieces();
      renderControl();
      setTimeout(resolve, 110);
    }, 62);
  });
}

// ================================================================
// state → board
// ================================================================

function forgetTable() {
  Object.assign(G, { gameId: null, round: 0, lastSeq: 0, logEvents: [], lastEv: null, watch: null, shown: {}, scores: new Map(), boardSig: '', sig: {}, pieces: new Map(), resultsKey: null });
}

function leaveTable() {
  if (!G.gameId) return;
  cancelAnimationFrame(G.timerRaf);
  resetQueue();
  forgetTable();
  sh.closeModal('results');
  sh.closeModal('intro');
  $('#pieces').innerHTML = '';
  $('#yards').innerHTML = '';
  $('#board-art').innerHTML = '';
  $('#standings').innerHTML = '';
  G.pieces.clear();
}

function renderState(s) {
  const g = s.game;
  // another room (or the same one joined again): nothing of the old table carries over
  if (sh.session !== G.room) {
    G.room = sh.session;
    forgetTable();
    sh.clearLog();
  }
  if (!g) return leaveTable();

  const boot = sh.app.booting;   // the first state after (re)connecting plays nothing
  const fresh = G.gameId !== g.id;
  if (fresh) {
    G.gameId = g.id;
    G.lastSeq = 0;
    if (!boot) { G.logEvents = []; sh.clearLog(); }
  }
  renderGame(s, g, boot, fresh);
}

function renderGame(s, g, boot, fresh) {
  const newRound = fresh || g.round !== G.round;
  if (newRound) {
    G.round = g.round;
    G.shown = {};
    G.lastEv = null;
    resetQueue();
    G.watch = g.myTable ?? g.tables[0]?.id ?? null;
    G.boardSig = '';
    G.dieFace = null;
    $('#pieces').innerHTML = '';
    G.pieces.clear();
    if (!boot) {
      // new tables: say who you are playing
      const tb = g.tables.find(x => x.id === g.myTable);
      if (tb) {
        const others = tb.players.filter(p => p.id !== me()).map(p => sh.nameOf(p.id, false)).join(', ');
        sh.toast(t('toast.newTable', { round: g.round, names: others }), 'good', 4500);
        sfx.turn();
      }
    }
  }
  if (!g.tables.some(x => x.id === G.watch)) G.watch = g.myTable ?? g.tables[0]?.id ?? null;
  sh.setRound(t('top.round', { n: g.round, target: g.settings.target }));

  const news = g.events.filter(e => e.seq > G.lastSeq);
  G.lastSeq = Math.max(G.lastSeq, ...g.events.map(e => e.seq), 0);
  for (const ev of news) logEvent(ev);

  const tb = watched();
  buildBoard(tb);
  if (tb) {
    if (boot || newRound || document.hidden) {
      syncPieces();
      if (newRound && !boot) dealIn();
      // what happened while the page was hidden: only what is said to me
      if (!newRound) for (const ev of news) if (ev.type === 'turn' || ev.type === 'timeout') animateEvent(ev, tb);
    } else play(news, tb);
  } else for (const ev of news) animateEvent(ev, null);
  renderWatchBar(g);
  renderControl();
  renderStandings(g);
  renderTables(g);
  startTimer();
  maybeShowResults(g, boot);

  const myTurn = tb && tb.current === me() && g.phase === 'play' && !tb.done;
  document.title = myTurn && document.hidden ? t('title.turn') : t('title.page');
  if (fresh && !boot && g.myTable !== null && !store.get('ludo.introSeen', false)) {
    store.set('ludo.introSeen', true);
    showIntro();
  }
}

// A quiet redraw (nothing replays): after the language changed, or another table came on screen
function redraw() {
  const s = sh.state;
  if (!s?.game) return;
  const was = sh.app.booting;
  sh.app.booting = true;
  renderState(s);
  sh.app.booting = was;
}

function renderWatchBar(g) {
  const bar = $('#watch-bar');
  const away = g.myTable !== null && G.watch !== g.myTable;
  const spectator = g.myTable === null;
  bar.classList.toggle('hidden', !away && !spectator);
  const html = spectator
    ? `<span>${esc(t('watch.spectator', { n: (G.watch ?? 0) + 1 }))}</span>`
    : `<span>${esc(t('watch.other', { n: G.watch + 1 }))}</span><button class="btn primary sm" type="button" data-watch="${g.myTable}">${icon('back')}${esc(t('watch.back'))}</button>`;
  if (bar.dataset.html !== html) { bar.dataset.html = html; bar.innerHTML = html; }
}

// ---------------- the dock: whose turn, what to do, how ----------------

const canRoll = () => Boolean(game()?.canRoll) && !G.rolling;

function renderControl() {
  const g = game();
  const tb = watched();
  if (!g || !tb) return;
  const mineTable = tb.id === g.myTable;
  const playing = g.phase === 'play' && !tb.done;
  const cur = tb.current;
  const myTurn = mineTable && playing && cur === me();
  const cp = seatOf(tb, cur);
  const meP = seatOf(tb, me());
  const auto = Boolean(sh.member(me())?.autoplay);

  // whose turn
  let line = '';
  if (g.phase === 'gameOver') line = t('turn.over');
  else if (g.phase === 'roundOver') line = t('turn.roundOver');
  else if (tb.done) line = t('turn.tableDone');
  else if (cur) line = myTurn ? t('turn.yours') : t('turn.theirs', { name: sh.nameOf(cur) });
  $('#turn-line').innerHTML = cp && playing ? `<i class="dot ${cp.color}"></i><span>${esc(line)}</span>` : esc(line);

  // what to do, and how
  let status = '';
  let explain = '';
  let quiet = false;
  if (g.phase === 'roundOver') {
    status = sh.isHost() && !g.settings.autoNext ? t('status.roundOverHost') : t('status.roundOver');
    explain = t(g.tables.length > 1 ? 'explain.nextRound' : 'explain.sameTable');
  } else if (g.phase === 'gameOver') {
    status = t('status.champion', { name: sh.nameOf(g.winner) });
  } else if (tb.done) {
    const place = tb.places?.find(x => x.id === me());
    status = place ? t('status.youPlaced', { place: t(`place.${place.place}`), points: place.points }) : t('status.tableDone');
    explain = t('explain.waitTables');
  } else if (g.myTable === null) {
    status = t('status.spectator');
    explain = t('explain.watching');
  } else if (auto) {
    status = t('status.autoplay');
  } else if (myTurn && g.canRoll) {
    status = t('status.roll');
    explain = t(meP.pieces.some(isRaid) ? 'explain.trapped' : meP.pieces.every(p => p < 0 || p === HOME) ? 'explain.needSix' : 'explain.roll');
  } else if (myTurn && g.canRaid?.length) {
    status = t('status.raid', { n: tb.die });
    explain = t('explain.raid');
  } else if (myTurn && g.canMove.length) {
    status = t('status.move', { n: tb.die });
    explain = t('explain.move');
  } else if (cur) {
    status = G.lastEv ? describe(G.lastEv) : t('status.waiting', { name: sh.nameOf(cur) });   // someone else is playing
    quiet = true;
  }
  const statusEl = $('#status');
  statusEl.classList.toggle('quiet', quiet);
  setText(statusEl, status);
  setText($('#explain'), explain);

  // the die: mine to roll while it is my turn and I haven't
  const die = $('#die');
  const ready = myTurn && g.canRoll && !G.rolling;
  const face = ready ? 'roll' : String(tb.die || 0);
  die.disabled = !ready;
  die.classList.toggle('ready', ready);
  for (const c of COLORS) die.classList.toggle(c, Boolean(cp) && playing && cp.color === c);
  if (!G.rolling && G.dieFace !== face) setDie(face);
  if (ready && !G.dieReady && !sh.app.booting && travel() === 'full') replay(die, 'beckon');
  G.dieReady = ready;
  die.setAttribute('aria-label', ready ? t('die.aria') : tb.die ? t('die.ariaValue', { n: tb.die }) : t('die.ariaIdle'));

  // autopilot: hand your turns over, take them back
  const ab = $('#btn-autoplay');
  const showAuto = mineTable && playing;
  ab.classList.toggle('hidden', !showAuto);
  ab.classList.toggle('on', auto);
  setLabel(ab, t(auto ? 'autoplay.off' : 'autoplay.on'), auto ? 'play' : '');
  ab.title = t('autoplay.title');
  if (showAuto) { ab.classList.toggle('primary', auto); } else ab.classList.remove('primary');

  // between rounds the host deals the next one from here, so the results sheet can be closed
  const over = g.phase === 'gameOver';
  const next = $('#btn-next');
  next.classList.toggle('hidden', !(sh.isHost() && g.phase !== 'play'));
  if (sh.isHost() && g.phase !== 'play') setLabel(next, t(over ? 'results.again' : 'res.next'), over ? 'refresh' : 'play');

  const dock = $('#control');
  dock.classList.toggle('my-turn', myTurn);
  if (meP) dock.style.setProperty('--mine', COLOR_HEX[meP.color]);
  $('#timer').classList.toggle('hidden', !(playing && g.settings.turnTimer && cur));
}

// replay a one-shot CSS animation class on an element; it goes once it has played
function replay(el, cls) {
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
  const done = e => {
    if (e.target !== el) return;
    el.classList.remove(cls);
    el.removeEventListener('animationend', done);
  };
  el.addEventListener('animationend', done);
}

// ---------------- standings and tables ----------------

function renderStandings(g) {
  const target = g.settings.target;
  setText($('#target-pill'), t('side.target', { n: target }));
  const tableOf = id => g.tables.find(x => x.players.some(p => p.id === id));
  const list = $('#standings');
  const before = new Map($$('li', list).map(li => [li.dataset.pid, li.getBoundingClientRect().top]));
  const old = G.scores;
  const pct = n => Math.min(100, (n / target) * 100);
  const tbNow = watched();
  const activeId = g.phase === 'play' && tbNow && !tbNow.done ? tbNow.current : null;
  const html = g.standings.map((s, i) => {
    const m = sh.member(s.id);
    const tb = tableOf(s.id);
    return `<li data-pid="${s.id}" class="${s.id === me() ? 'me' : ''}${s.id === activeId ? ' turn' : ''}" style="--pc:${hexOf(s.id)}">
      <span class="rank">${i + 1}</span>${seatAvatar(s.id)}
      <span class="st-main"><span class="st-name">${esc(sh.nameOf(s.id))}${m?.autoplay ? `<span class="tag">${esc(t('tag.autoplay'))}</span>` : ''}${sh.voiceTag(m)}</span>
        <span class="bar"><i style="width:${pct(old.get(s.id) ?? s.score)}%"></i></span></span>
      <span class="st-score"><b>${s.score}</b><small>${tb ? esc(t('side.atTable', { n: tb.id + 1 })) : esc(t('side.waiting'))}${s.wins ? `${icon('trophy', 'sm')}${s.wins}` : ''}</small></span>
    </li>`;
  }).join('');
  if (html === G.sig.standings) return;
  G.sig.standings = html;
  list.innerHTML = html;
  G.scores = new Map(g.standings.map(s => [s.id, s.score]));
  for (const s of g.standings) {
    const li = $(`[data-pid="${s.id}"]`, list);
    if (sh.voice.isSpeaking(s.id)) li.setAttribute('data-speaking', '');
    const was = old.get(s.id);
    if (was === undefined || was === s.score) continue;
    // the bar grows to the new score, and the points won float up
    requestAnimationFrame(() => { const bar = li.querySelector('.bar i'); if (bar) bar.style.width = `${pct(s.score)}%`; });
    if (s.score > was && fxOn()) {
      const num = li.querySelector('.st-score b');
      if (num) replay(num, 'score-pop');
      const plus = document.createElement('span');
      plus.className = 'plus';
      plus.textContent = `+${s.score - was}`;
      li.querySelector('.st-score').appendChild(plus);
      plus.addEventListener('animationend', () => plus.remove(), { once: true });
    }
    // the row slides from where it was
    const top = before.get(s.id);
    const dy = top === undefined ? 0 : top - li.getBoundingClientRect().top;
    if (dy && fxOn()) li.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 500, easing: 'cubic-bezier(.3,1.3,.5,1)' });
  }
}

function renderTables(g) {
  const html = g.tables.map(tb => {
    const cur = tb.done ? null : seatOf(tb, tb.current);
    // who is playing there: their colour; a finished table: a check
    const state = tb.done ? icon('check', 'sm') : cur ? `<i class="dot ${cur.color}"></i>` : '';
    return `<button class="ttab${tb.id === G.watch ? ' on' : ''}" type="button" role="tab" aria-selected="${tb.id === G.watch}" data-watch="${tb.id}">
      ${esc(t('tables.name', { n: tb.id + 1 }))}${tb.id === g.myTable ? `<span class="tag">${esc(t('tag.you'))}</span>` : state}
    </button>`;
  }).join('');
  if (html === G.sig.tables) return;
  G.sig.tables = html;
  $('#tables-panel').classList.toggle('hidden', g.tables.length < 2);
  $('#tables').innerHTML = html;
}

// ---------------- the turn timer ----------------

function startTimer() {
  cancelAnimationFrame(G.timerRaf);
  const tick = () => {
    const g = game();
    if (!g || document.body.dataset.screen !== 'game') return;   // the loop ends with the game
    const tb = watched();
    const bar = $('#timer');
    const limit = g.settings.turnTimer;
    if (tb && g.phase === 'play' && limit && !tb.done && tb.current) {
      const left = Math.max(0, tb.turnStartedAt + limit * 1000 - now());
      bar.classList.remove('hidden');
      bar.firstElementChild.style.width = `${(left / (limit * 1000)) * 100}%`;
      bar.classList.toggle('low', left < 6000);
      const sec = Math.ceil(left / 1000);
      if (tb.current === me() && sec <= 5 && sec > 0 && sec !== G.lastTickSec && !document.hidden) { G.lastTickSec = sec; sfx.tick(); }
    } else { bar.classList.add('hidden'); G.lastTickSec = -1; }
    const cd = $('#next-countdown');
    if (cd && g.phase === 'roundOver' && g.roundEndedAt) cd.textContent = Math.max(0, Math.ceil((g.roundEndedAt + NEXT_ROUND_MS - now()) / 1000));
    G.timerRaf = requestAnimationFrame(tick);
  };
  G.timerRaf = requestAnimationFrame(tick);
}

// ================================================================
// events: sounds, bubbles, toasts, the log
// ================================================================

// Sounds and effects for one event. Events at the table on screen come here through the
// queue, in order with the walks; `tb` is null when no table is on screen.
function animateEvent(ev, tb) {
  const g = game();
  if (!g) return;
  const mine = ev.player === me();
  const here = Boolean(tb) && ev.table === tb.id;
  const die = $('#die');
  switch (ev.type) {
    case 'gameOver': {
      if (ev.winner === me()) {
        sfx.win();
        if (fxOn()) { vfx.shout(t('fx.champion'), { color: '#ffd23f', glow: '#ffd23f', at: boardRect() }); vfx.confetti(5000); vfx.fireworks(3500); }
      } else {
        sfx.lose();
        if (fxOn() && ev.winner) vfx.shout(t('fx.winner', { name: sh.nameOf(ev.winner) }), { size: .55, at: boardRect() });
      }
      return;
    }
    case 'tableDone': {
      const place = ev.places?.find(p => p.id === me());
      if (!place) return;
      sh.toast(t('toast.placed', { place: t(`place.${place.place}`), points: place.points }), place.place === 1 ? 'good' : 'info', 4000);
      if (place.place === 1) {
        sfx.win();
        if (fxOn()) { vfx.shout(t('fx.first'), { color: '#ffd23f', glow: '#ffd23f', size: .8, at: boardRect() }); vfx.confetti(3000); }
      }
      return;
    }
    case 'turn':
      if (mine && ev.table === g.myTable) {
        sfx.turn();
        vibrate(50);
        if (document.hidden) document.title = t('title.turn');
      }
      return;
    case 'timeout':
      if (mine) sh.toast(t('toast.timeout'), 'info');
      return;
    default: break;
  }
  if (!here) return;
  switch (ev.type) {
    // on the die (its label repeats its face), not over the words beside it
    case 'noMove': sh.bubble(die, t('bubble.noMove'), 'bad', 'on'); break;
    case 'threeSixes': sh.bubble(die, t('bubble.threeSixes'), 'bad', 'on'); break;
    case 'again': if (ev.why !== 'six') sh.bubble(die, t(`bubble.again.${ev.why}`), 'good', 'on'); break;
    case 'home': fxHome(ev); break;
    case 'finished':
      sfx.home();
      sh.toast(t(mine ? 'fx.youFinished' : 'fx.finished', { name: sh.nameOf(ev.player) }), mine ? 'good' : 'info', 2500);
      break;
    default: break;
  }
}

const boardRect = () => $('#board').getBoundingClientRect();

// Getting a piece home: a golden sparkle burst, concentric rings, and the word on the board.
function fxHome(ev) {
  sfx.home();
  const el = G.pieces.get(`${ev.player}:${ev.piece}`);
  if (!el || !fxOn()) return;
  const at = groundPoint(el);
  const pc = hexOf(ev.player);
  vfx.shockwave(at.x, at.y, '#ffd23f', { from: 4, to: unit() * 2.5, width: 5, life: .65, alpha: .9 });
  vfx.shockwave(at.x, at.y, pc, { from: 2, to: unit() * 1.9, width: 3.5, life: .5, alpha: .85 });
  vfx.burst(at.x, at.y, ['#ffd23f', '#fff3a8', pc, '#ffffff'], { n: 26, speed: 6.2, life: .72 });
  vfx.stamp(el, t('fx.home'), pc);
}

function describe(ev) {
  const name = id => esc(sh.nameOf(id));
  const p = {
    name: name(ev.player),
    victim: ev.victim ? name(ev.victim) : '',
    victimMe: ev.victim === me(),
    value: ev.value,
    steps: ev.path ? ev.path.length : ev.to - Math.max(ev.from ?? 0, 0),
    place: ev.place ? t(`place.${ev.place}`) : '',
    n: ev.round,
    table: ev.table != null ? ev.table + 1 : '',
    why: ev.why,
    me: ev.player === me(),
  };
  if (ev.type === 'move') {
    if (ev.from === -1) return t('ev.out', p);
    if (ev.raid) return t('ev.raid', { ...p, victim: name(ev.raid), victimMe: ev.raid === me() });
    if (isRaid(ev.from)) return t(isRaid(ev.to) ? 'ev.back' : 'ev.backOut', p);
    if (ev.to === HOME) return null;   // the "home" event tells it
    return t('ev.move', p);
  }
  if (ev.type === 'tableDone') return t('ev.tableDone', { table: p.table, places: ev.places.map(x => `${name(x.id)} +${x.points}`).join(', ') });
  return has(`ev.${ev.type}`) ? t(`ev.${ev.type}`, p) : null;
}

function logEvent(ev, keep = true) {
  if (keep) {
    G.logEvents.push(ev);
    if (G.logEvents.length > 300) G.logEvents.shift();
  }
  const text = describe(ev);
  if (!text) return;
  const g = game();
  const table = g && g.tables.length > 1 && ev.table != null ? `<b class="muted">${esc(t('tables.short', { n: ev.table + 1 }))}</b> ` : '';
  sh.logLine(`${table}${text}`, { dot: ev.player ? hexOf(ev.player) : '' });
  if (ev.table === G.watch && ev.type !== 'turn') G.lastEv = ev;
}

// ================================================================
// results between rounds and at the end
// ================================================================

function maybeShowResults(g, boot) {
  if (g.phase === 'play') {
    if (G.resultsKey) { sh.closeModal('results'); G.resultsKey = null; }
    return;
  }
  const key = `${g.id}:${g.round}:${g.phase}`;
  if (G.resultsKey === key) {
    if (sh.isOpen('results') && G.resultsView === 'results') renderResultsActions();
    return;
  }
  G.resultsKey = key;
  if (boot) { setTimeout(() => { if (G.resultsKey === key) showResults(false); }, 80); return; }
  // let the last walk and the celebration play first
  const gen = G.walkGen;
  // if something dropped the queue meanwhile (the tab was hidden), the sheet still comes
  G.walking.then(() => sleep(1000)).then(() => { if (G.resultsKey === key) showResults(!document.hidden && gen === G.walkGen); });
}

// The standings as a table: place, player, tables won, score with its bar to the target
function standingRows(list, g, winner) {
  const target = Math.max(1, g.settings.target);
  return list.map((p, i) => {
    const m = sh.member(p.id);
    return `<tr data-id="${p.id}" class="${p.id === me() ? 'me' : ''}${winner === p.id ? ' winner' : ''}">
      <td class="num place">${i + 1}</td>
      <td><div class="who">${avatarHtml(m, 'sm')}<span>${esc(sh.nameOf(p.id))}${m?.autoplay ? ` <span class="tag">${esc(t('tag.autoplay'))}</span>` : ''}</span></div></td>
      <td class="num wins">${p.wins ? `${icon('trophy', 'sm')}${p.wins}` : ''}</td>
      <td class="num">${p.score}<div class="score-bar"><i style="width:${Math.min(100, (p.score / target) * 100)}%"></i></div></td>
    </tr>`;
  }).join('');
}

function showResults(celebrate) {
  const g = game();
  if (!g || g.phase === 'play') return;
  G.resultsView = 'results';
  const over = g.phase === 'gameOver';
  const won = over && g.winner === me();
  const title = over ? (won ? t('results.youWin') : t('results.champion', { name: sh.nameOf(g.winner) })) : t('results.round', { n: g.round });
  const tables = (g.lastRound || []).map(r => `
    <div class="res-table"><h3>${esc(t('tables.name', { n: r.table + 1 }))}</h3>
      ${(r.places || []).map(p => `<div class="res-row${p.id === me() ? ' me' : ''}"><span>${esc(t(`place.${p.place}`))}</span><span class="who">${avatarHtml(sh.member(p.id), 'sm')}<span>${esc(sh.nameOf(p.id))}</span></span><b class="gain${p.points ? ' pts' : ''}">${p.points ? `+${p.points}` : '0'}</b></div>`).join('')}
    </div>`).join('');
  const sub = over
    ? t('results.final')
    : !g.settings.autoNext
      ? esc(t(sh.isHost() ? 'results.nextHost' : 'results.noAuto', { name: sh.hostName() }))
      : t('results.nextIn') + ' <b id="next-countdown"></b> s · ' + esc(t('results.mixed'));
  $('#results-body').innerHTML = `
    <p class="results-title">${icon('trophy')}${esc(title)}</p>
    <p class="results-sub">${sub}</p>
    ${tables ? `<div class="res-tables">${tables}</div>` : ''}
    <table class="results-table standings-table"><thead><tr><th></th><th></th><th>${esc(t('res.wins'))}</th><th>${esc(t('res.score'))}</th></tr></thead><tbody>${standingRows(g.standings, g, g.winner)}</tbody></table>`;
  renderResultsActions();
  sh.openModal('results');
  if (celebrate && won) vibrate([80, 60, 80]);
}

function renderResultsActions() {
  const g = game();
  const box = $('#results-actions');
  if (!g || G.resultsView !== 'results') return;
  const over = g.phase === 'gameOver';
  let html = `<button class="btn ghost" type="button" data-close>${esc(t('res.viewBoard'))}</button>`;
  if (sh.isHost()) {
    html += over
      ? `<button class="btn" type="button" data-host="lobby">${esc(t('results.lobby'))}</button><button class="btn primary" type="button" data-host="start">${esc(t('results.again'))}</button>`
      : `<button class="btn primary" type="button" data-host="nextRound">${esc(t('results.nextNow'))}</button>`;
  }
  box.innerHTML = html;
}

function showScoreboard() {
  const g = game();
  if (!g) return;
  G.resultsView = 'scores';
  $('#results-body').innerHTML = `
    <p class="results-title">${icon('trophy')}${esc(t('side.standings'))}</p>
    <p class="results-sub">${esc(t('top.round', { n: g.round, target: g.settings.target }))}</p>
    <table class="results-table standings-table"><thead><tr><th></th><th></th><th>${esc(t('res.wins'))}</th><th>${esc(t('res.score'))}</th></tr></thead><tbody>${standingRows(g.standings, g, null)}</tbody></table>`;
  $('#results-actions').innerHTML = `<button class="btn primary" type="button" data-close>${esc(t('modal.close'))}</button>`;
  sh.openModal('results');
}

// ================================================================
// first game
// ================================================================

function showIntro() {
  const g = game();
  const mine = seatOf(g?.tables.find(x => x.id === g.myTable), me());
  $('#intro-you').innerHTML = mine
    ? `<span class="${mine.color}">${pawnSvg()}</span><span>${esc(t('intro.you', { color: t(`color.${mine.color}`) }))}</span>`
    : '';
  sh.openModal('intro');
}

// ================================================================
// language, keyboard
// ================================================================

// Everything drawn from words is drawn again, quietly (no replayed sounds or animations).
function relabel() {
  G.sig = {};
  G.boardSig = '';
  $('#yards').innerHTML = '';
  $('#standings').innerHTML = '';
  $('#tables').innerHTML = '';
  for (const ev of G.logEvents) logEvent(ev, false);
  if (game()) redraw();
  if (sh.isOpen('results')) {
    if (G.resultsView === 'scores') showScoreboard();
    else showResults(false);
  }
}

function onKey(e) {
  const g = game();
  if (!g || document.body.dataset.screen !== 'game' || sh.modalOpen()) return;
  const k = e.key.toLowerCase();
  if (k === 'r' || k === ' ') {
    if (canRoll()) { e.preventDefault(); roll(); }
  } else if (/^[1-4]$/.test(k)) moveByIndex(Number(k) - 1);
  else if (k === 'a') toggleAutoplay();
  else if (k === 'b') backToMine();
}

// ================================================================
// wiring
// ================================================================

function roll() {
  if (!canRoll() || Date.now() - G.rollAt < 400) return;   // a double tap is one roll
  G.rollAt = Date.now();
  sh.act('roll');
}

// A movable piece was tapped (or an opponent's piece I can catch: a raid)
function movePiece(el) {
  const g = game();
  if (!g || watched()?.id !== g.myTable || G.rolling) return;
  if (el.dataset.raid != null) return sh.act('move', { piece: Number(el.dataset.raid), raid: true });
  const k = Number(el.dataset.k);
  if (g.canMove.includes(k)) sh.act('move', { piece: k });
  else if ((g.canRaid || []).some(r => r.piece === k)) sh.act('move', { piece: k, raid: true });
}

function moveByIndex(k) {
  const el = $(`#pieces .piece.mine[data-k="${k}"]`);
  if (el && (el.classList.contains('movable') || el.classList.contains('target'))) movePiece(el);
}

function toggleAutoplay() {
  if (watched()?.id !== game()?.myTable) return;
  sh.act('autoplay', { on: !sh.member(me())?.autoplay });
}

function backToMine() {
  const g = game();
  if (g && g.myTable !== null && G.watch !== g.myTable) watchTable(g.myTable);
}

function watchTable(id) {
  if (id === G.watch) return;
  G.watch = id;
  resetQueue();
  redraw();   // the other table, as it is: nothing of this table's queue is kept
}

const anchorFor = id => $(`#yards .yard-name[data-pid="${id}"]`) || $(`#standings [data-pid="${id}"]`) || null;

function wire() {
  for (const el of $$('.lp')) el.innerHTML = pawnSvg();

  $('#die').addEventListener('click', roll);
  $('#pieces').addEventListener('click', e => {
    const piece = e.target.closest('.piece');
    if (piece) movePiece(piece);
  });
  // tapping the board on your turn rolls too
  $('#board').addEventListener('click', e => { if (!e.target.closest('.piece')) roll(); });
  document.addEventListener('click', e => {
    const w = e.target.closest('[data-watch]');
    if (w) watchTable(Number(w.dataset.watch));
  });
  $('#btn-autoplay').addEventListener('click', toggleAutoplay);
  $('#btn-next').addEventListener('click', () => { const g = game(); if (g) sh.act(g.phase === 'gameOver' ? 'start' : 'nextRound'); });

  // a square is a 15th of the board, whatever size the board takes
  const board = $('#board');
  const fit = () => board.style.setProperty('--u', `${board.clientWidth / 15}px`);
  new ResizeObserver(fit).observe(board);
  fit();
}

// ================================================================
// go
// ================================================================

// same split as the server: as even as possible, never more than 4
function tableSizes(n) {
  if (n < 2) return [];
  const k = Math.ceil(n / 4);
  const base = Math.floor(n / k);
  return Array.from({ length: k }, (_, i) => base + (i < n % k ? 1 : 0));
}

// The shell moves the board out of its template first, so its buttons exist to be wired.
sh = createShell({
  game: 'ludo',
  title: 'title.page',
  settings: SETTINGS_UI,
  hasEffects: true,
  lobbyExtra: s => {
    const sizes = tableSizes(s.members.length);
    if (!sizes.length) return '';
    return `<span class="lobby-tables">${icon('users')}${esc(t(sizes.length === 1 ? 'lobby.oneTable' : 'lobby.tables', { n: sizes.length, sizes: sizes.join(' + ') }))}</span>`;
  },
  menuExtras: [{ icon: 'trophy', label: () => t('menu.scores'), show: s => Boolean(s?.game), run: showScoreboard }],
  onState: renderState,
  onRelabel: relabel,
  onScreen: () => { $('.ludo').scrollTop = 0; },   // (back to the board, not where the standings were left)
  onKey,
  anchorFor,
});
wire();
