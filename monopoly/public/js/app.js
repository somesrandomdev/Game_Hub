// Monopoly Night: the board. Everything around it (the home and lobby screens, the chat, the
// menu, who may join, the connection) is the shared shell's; this file prints the board, moves
// the tokens and turns what the server says into dice, cards and deals.

import { sfx } from '/shared/sound.js';
import { bubble, vibrate, motion } from '/shared/fx.js';
import * as vfx from '/shared/vfx.js';
import { icon, svgIcon } from '/shared/icons.js';
import { $, $$, esc, avatarHtml, store, sleep } from '/shared/util.js';
import { t, has, money, sqName, sqShort } from './i18n.js';
import { createShell } from '/shared/shell.js';

async function loadBoard() {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch('board.json');
      if (res.ok) return await res.json();
    } catch { /* retry transient Wi-Fi blip */ }
    await sleep(350 * (attempt + 1));
  }
  const box = document.createElement('div');
  box.className = 'conn-banner';
  box.textContent = t('err.connection');
  document.body.appendChild(box);
  throw new Error('Could not load board.json');
}
const BOARD = await loadBoard();
const SQ = BOARD.squares;
const GROUP_SQ = {};
for (const sq of SQ) if (sq.group) (GROUP_SQ[sq.group] ||= []).push(sq.i);
const GROUP_HEX = { brown: '#8a5a3b', lightblue: '#9fd6ee', pink: '#d63c95', orange: '#f2921d', red: '#e5322d', yellow: '#f5d300', green: '#2f9e4f', darkblue: '#1f4fa8', rail: '#1d1a16', util: '#7d7566' };
const groupOf = i => SQ[i].group;
const hexOfGroup = g => GROUP_HEX[g] || '#8a8a8a';
const mortgageValue = i => SQ[i].price / 2;
const unmortgageCost = i => Math.ceil((mortgageValue(i) * 11) / 10);

// ================================================================
// settings, icons, state
// ================================================================

const SETTINGS_UI = [
  { key: 'timeLimit', hint: true, type: 'select', options: [[0, () => t('opt.noLimit')], ...[30, 45, 60, 90].map(m => [m, () => t('opt.minutes', { n: m })])] },
  { key: 'startCash', hint: true, type: 'select', options: [1000, 1500, 2000, 2500].map(v => [v, () => money(v)]) },
  { key: 'dealProps', hint: true, type: 'select', options: [[0, () => t('opt.off')], ...[2, 3].map(n => [n, () => t('opt.props', { n })])] },
  { key: 'turnTimer', hint: true, type: 'select', options: [[0, () => t('opt.off')], ...[30, 60, 90].map(n => [n, () => t('opt.seconds', { n })])] },
  { key: 'auctions', hint: true, type: 'bool' },
  { key: 'freeParking', hint: true, type: 'bool' },
  { key: 'doubleGo', hint: true, type: 'bool' },
];

// Monopoly's own icons, drawn by the rules of the shared set (shared/icons.js): 24 × 24, a
// 1.75 px stroke in the current colour.
const I = {
  go: '<path d="M4 12h15M13 6l6 6-6 6"/>',
  chance: '<path d="M8.8 9a3.2 3.2 0 1 1 4.9 2.7c-1 .6-1.7 1.3-1.7 2.6M12 18v.5"/>',
  chest: '<path d="M4 11V9.5A3.5 3.5 0 0 1 7.5 6h9A3.5 3.5 0 0 1 20 9.5V11M4 11h16v8.5H4zM10 11v3h4v-3"/>',
  rail: '<rect x="6" y="3.5" width="12" height="11.5" rx="3"/><path d="M6 10h12M9.5 6.8v.6M14.5 6.8v.6M9 19.5l1.7-4.5M15 19.5l-1.7-4.5M7.5 19.5h9"/>',
  bulb: '<path d="M9 17.5h6M10 20.5h4M8.5 14a6 6 0 1 1 7 0c-.9.8-1.5 1.5-1.5 3.5h-4c0-2-.6-2.7-1.5-3.5z"/>',
  drop: '<path d="M12 3.5S6 10 6 14a6 6 0 0 0 12 0c0-4-6-10.5-6-10.5z"/>',
  coins: '<ellipse cx="12" cy="6.5" rx="7" ry="3"/><path d="M5 6.5v5.5c0 1.7 3.1 3 7 3s7-1.3 7-3V6.5M5 12v5c0 1.7 3.1 3 7 3s7-1.3 7-3v-5"/>',
  car: '<path d="M4.5 12.5l1.7-4.4A2 2 0 0 1 8 6.8h8a2 2 0 0 1 1.8 1.3l1.7 4.4M4 12.5h16a1 1 0 0 1 1 1V17h-2.3M3 17v-3.5a1 1 0 0 1 1-1M7.3 17h9.4"/><circle cx="5.3" cy="17" r="1.7"/><circle cx="18.7" cy="17" r="1.7"/>',
  bars: '<rect x="5" y="4" width="14" height="16" rx="2"/><path d="M9.7 4v16M14.3 4v16"/>',
  tojail: '<path d="M3 8h8M8 4.5L11.5 8 8 11.5"/><rect x="12.5" y="12" width="8" height="8" rx="1.8"/><path d="M14.8 12v-2a1.7 1.7 0 0 1 3.4 0v2M4.5 20.5V14"/>',
  gavel: '<path d="M8 6.5l4-4 5.5 5.5-4 4zM12 10.5l-7 7M9.5 20.5H20"/>',
  ticket: '<rect x="4" y="7" width="16" height="10" rx="2"/><path d="M14.5 7v10" stroke-dasharray="1.4 2.6"/>',
  dice: '<rect x="4" y="4" width="16" height="16" rx="4.5"/><path d="M8.7 8.7v.5M15.3 8.7v.5M12 12v.5M8.7 15.3v.5M15.3 15.3v.5" stroke-width="2.8"/>',
};
const gi = (name, cls = '') => svgIcon(I[name] || '', cls);
// a mark for a button: one of Monopoly's icons, or one of the shared set
const markOf = name => (I[name] ? gi(name) : icon(name));
const sqIcon = sq => ({ chance: 'chance', chest: 'chest', tax: 'coins', rail: 'rail', parking: 'car', gotojail: 'tojail', go: 'go' }[sq.type] || (sq.i === 12 ? 'bulb' : 'drop'));

const HOUSE = '<svg class="house" viewBox="0 0 12 10" aria-hidden="true"><path class="h-base" d="M6 1 11 5H9.6V9H2.4V5H1z"/><path class="h-shade" d="M6 5h3.6v4H6z"/><path class="h-roof" d="M6 1 11 5H6z"/></svg>';
const HOTEL = '<svg class="hotel" viewBox="0 0 20 10" aria-hidden="true"><rect class="ht-base" x="1" y="1.5" width="18" height="7" rx="1.2"/><rect class="ht-roof" x="1.6" y="2.1" width="16.8" height="2.4" rx=".6"/><rect class="ht-shade" x="10" y="1.5" width="8.5" height="7" rx=".6"/></svg>';
const bldHtml = h => (h === 5 ? HOTEL : HOUSE.repeat(h));

// How a token travels. A hidden tab shows nothing (tokens just move). With reduced motion
// nothing hops or flies, but a token still travels to its square, in a straight line: where it
// went is the point, the hop is the fun.
const travel = () => (document.hidden ? 'still' : motion.reduced ? 'calm' : 'full');
const fxOn = () => !motion.reduced && !document.hidden;

const G = {
  room: null,          // the seat the board was drawn for
  gameId: null,
  lastSeq: 0,
  logEvents: [],       // kept so the log can be redrawn when the language changed
  story: [],
  shown: {},           // player id → the square their token is drawn on (tokens walk there)
  at: new Map(),       // player id → "x,y" where their token stands, in board pixels
  tokens: new Map(),   // player id → its element
  chain: Promise.resolve(),
  gen: 0,              // bumped to drop what is queued (new game, hidden tab)
  pending: 0,          // events still waiting to play: when they pile up, tokens hurry
  rolling: false,
  sent: {},            // when each action was last sent (a double tap is one)
  deed: null,          // the square whose card is open
  sheet: null,         // the player whose sheet is open
  trade: null,         // the trade being written: { to, give, take }
  auctionSeen: null,
  offerSeen: null,
  resultsKey: null,
  cardTimer: 0,
  boardSig: '',
  prevHouses: null,
  prevCash: new Map(),
  timerRaf: 0,
  lastTickSec: -1,
};

let sh;   // the shared shell, once createShell() has run
const me = () => sh.me();
const game = () => sh.state?.game;
const now = () => Date.now() + sh.skew;
const playerOf = id => game()?.players.find(p => p.id === id);
const inGame = () => Boolean(playerOf(me())) && !playerOf(me()).bankrupt;
const colorOf = id => sh.colorOf(id);

function setText(el, text) { if (el.textContent !== text) el.textContent = text; }

// HTML that is only redrawn when it changed, so a button keeps the focus it had
function setHtml(box, html) {
  if (box.dataset.html === html) return;
  const focus = box.contains(document.activeElement) ? document.activeElement : null;
  const key = focus && (focus.dataset.act || focus.dataset.manage || focus.dataset.deed || focus.dataset.pid || focus.dataset.partner || focus.dataset.bid);
  box.dataset.html = html;
  box.innerHTML = html;
  if (key) box.querySelector(`[data-act="${key}"], [data-manage="${key}"], [data-deed="${key}"], [data-pid="${key}"], [data-partner="${key}"], [data-bid="${key}"]`)?.focus({ preventScroll: true });
}

// ================================================================
// the board: printed once, any size
// ================================================================

// GO is the bottom right corner; from there the squares run clockwise.
function cellOf(i) {
  if (i <= 10) return { row: 11, col: 11 - i, side: 'b' };
  if (i <= 20) return { row: 11 - (i - 10), col: 1, side: 'l' };
  if (i <= 30) return { row: 1, col: 1 + (i - 20), side: 't' };
  return { row: 1 + (i - 30), col: 11, side: 'r' };
}

function tileInner(sq) {
  const name = `<span class="nm">${esc(sqShort(sq.i))}</span>`;
  const mark = sqIcon(sq);
  if (sq.price != null) {
    const band = sq.type === 'street' ? `<span class="band"><span class="bld"></span></span>` : '';
    return `<span class="tile-in g-${sq.group}">${band}${sq.type !== 'street' ? gi(mark, 'icon') : ''}${name}<span class="pr">${money(sq.price)}</span><span class="foot"></span></span>`;
  }
  switch (sq.type) {
    case 'go': return `<span class="tile-in">${gi('go', 'icon')}${name}<span class="sub">${esc(t('board.collect', { amount: money(200) }))}</span></span>`;
    case 'jail': return `<span class="tile-in"><span class="cell">${gi('bars', 'icon')}<b>${esc(t('board.inJail'))}</b></span><span class="visit">${esc(t('board.visiting'))}</span></span>`;
    case 'parking': return `<span class="tile-in">${name}${gi('car', 'icon')}<span class="pot"></span></span>`;
    case 'gotojail': return `<span class="tile-in">${gi('tojail', 'icon')}${name}</span>`;
    case 'tax': return `<span class="tile-in">${gi('coins', 'icon')}${name}<span class="pr">${money(sq.amount)}</span></span>`;
    default: return `<span class="tile-in">${gi(mark, 'icon')}${name}</span>`;
  }
}

function buildBoard() {
  $('#board').insertAdjacentHTML('afterbegin', SQ.map(sq => {
    const { row, col, side } = cellOf(sq.i);
    const corner = row === 1 || row === 11 ? (col === 1 || col === 11) : false;
    return `<button class="tile side-${side} t-${sq.type}${corner ? ' corner' : ''}" type="button" data-sq="${sq.i}" style="grid-area:${row} / ${col}">${tileInner(sq)}</button>`;
  }).join(''));
  G.boardSig = '';
}

// One number sizes the whole board: the width of a square.
const cell = () => parseFloat($('#board').style.getPropertyValue('--c')) || 30;

// the centre of a square, in board pixels
function tileCenter(i) {
  const c = cell();
  const edge = k => (k === 1 ? 0 : 1.6 * c + (k - 2) * c);
  const size = k => (k === 1 || k === 11 ? 1.6 * c : c);
  const { row, col } = cellOf(i);
  return { x: edge(col) + size(col) / 2, y: edge(row) + size(row) / 2 };
}

// as large as the room allows, leaving the players some under or beside the board
const WIDE = matchMedia('(orientation: landscape), (min-width: 700px)');
// the players beside the board, but the column is taller than it is wide: the board leads
const TALL = matchMedia('(min-width: 700px) and (orientation: portrait)');
// the middle of the board is nine squares high. Below this it can't hold the last moves and the
// advice: the advice then leaves the board for the line under it (css)
const ROOMY_MIDDLE = 430;
function layoutBoard() {
  const stage = $('.stage');
  if (!stage || !stage.clientWidth || document.body.dataset.screen !== 'game') return;
  const body = $('#game-body').clientHeight;
  // narrow and upright: the board is as wide as the screen, and the advice and the players go
  // under it (the screen scrolls when the height doesn't hold all of it)
  const room = TALL.matches
    ? Math.min(stage.clientWidth, body - 140)
    : WIDE.matches
      ? Math.min(stage.clientWidth, stage.clientHeight)
      : stage.clientWidth;
  const c = Math.max(18, Math.floor((room - 6) / 12.2));
  $('#board').style.setProperty('--c', `${c}px`);
  $('.mono').classList.toggle('roomy', c * 9 >= ROOMY_MIDDLE);
  placeTokens({ slide: false });
}

// whose is what, the houses, the square on offer
function renderBoard(g) {
  const sig = JSON.stringify([g.owner, g.houses, g.mortgaged, g.offer, g.auction?.square, g.settings.freeParking, g.pot, g.players.map(p => sh.member(p.id)?.color), document.documentElement.lang]);
  if (sig === G.boardSig) return;
  G.boardSig = sig;
  const prevH = G.prevHouses;
  const freshHouses = Boolean(prevH);
  for (const el of $$('#board .tile')) {
    const i = Number(el.dataset.sq);
    const sq = SQ[i];
    const owner = g.owner[i];
    el.classList.toggle('owned', Boolean(owner));
    el.classList.toggle('mortgaged', Boolean(g.mortgaged[i]));
    el.classList.toggle('mine', owner === me());
    el.classList.toggle('offer', (g.phase === 'play' && g.offer === i) || g.auction?.square === i);
    if (owner) el.style.setProperty('--owner', colorOf(owner)); else el.style.removeProperty('--owner');
    const bld = $('.bld', el);
    if (bld) {
      const count = g.houses[i];
      bld.innerHTML = bldHtml(count);
      if (freshHouses && count > (prevH[i] || 0) && fxOn()) {
        const piece = bld.lastElementChild;
        if (piece) piece.classList.add('pop');
      }
    }
    const pot = $('.pot', el);
    if (pot) pot.textContent = g.settings.freeParking && g.pot ? money(g.pot) : '';
    let state = '';
    if (owner) state = `${t('tile.owned', { name: sh.nameOf(owner) })}${g.houses[i] ? `. ${t(g.houses[i] === 5 ? 'tile.hotel' : 'tile.houses', { n: g.houses[i] })}` : ''}${g.mortgaged[i] ? `. ${t('tile.mortgaged')}` : ''}`;
    else if (sq.price != null) state = t('tile.free', { amount: money(sq.price) });
    const label = `${sqName(i)}. ${state}. ${t('tile.card')}`;
    if (el.getAttribute('aria-label') !== label) el.setAttribute('aria-label', label);
  }
  G.prevHouses = g.houses.slice();
}

// ================================================================
// tokens
// ================================================================

function tokenEl(id) {
  let el = G.tokens.get(id);
  if (!el) {
    el = document.createElement('div');
    el.className = 'token';
    el.dataset.token = id;
    G.tokens.set(id, el);
    $('#tokens').appendChild(el);
  }
  return el;
}

// a token is its counter and its shadow; mine carries a tag, a prisoner a lock
function tokenParts(el, id) {
  const mine = id === me();
  const jailed = Boolean(playerOf(id)?.jailed) && G.shown[id] === 10;
  const key = `${mine}|${jailed}`;
  if (el.dataset.parts === key) return;
  el.dataset.parts = key;
  el.classList.toggle('me', mine);
  el.innerHTML = `<i class="t-shadow" aria-hidden="true"></i><span class="t-body"></span>${mine ? `<span class="t-tag">${esc(t('youShort'))}</span>` : ''}${jailed ? `<span class="t-lock">${icon('lock')}</span>` : ''}`;
}

// Tokens sharing a square line up along it, two abreast at most: across a square there is
// room for two. [across, along] in squares; corners get a tighter block.
const LINEUP = [
  [[0, 0]],
  [[0, -.4], [0, .4]],
  [[0, -.62], [-.28, .3], [.28, .3]],
  [[-.28, -.5], [.28, -.5], [-.28, .5], [.28, .5]],
  [[-.28, -.62], [.28, -.62], [-.28, 0], [.28, 0], [0, .62]],
  [[-.28, -.62], [.28, -.62], [-.28, 0], [.28, 0], [-.28, .62], [.28, .62]],
  [[-.28, -.66], [.28, -.66], [-.28, -.22], [.28, -.22], [-.28, .22], [.28, .22], [0, .66]],
  [[-.28, -.66], [.28, -.66], [-.28, -.22], [.28, -.22], [-.28, .22], [.28, .22], [-.28, .66], [.28, .66]],
];
const CORNER = [
  [[0, 0]],
  [[-.35, 0], [.35, 0]],
  [[-.4, -.3], [.4, -.3], [0, .4]],
  [[-.38, -.38], [.38, -.38], [-.38, .38], [.38, .38]],
  [[-.42, -.38], [0, -.38], [.42, -.38], [-.42, .38], [.42, .38]],
  [[-.42, -.38], [0, -.38], [.42, -.38], [-.42, .38], [0, .38], [.42, .38]],
  [[-.5, -.4], [-.17, -.4], [.17, -.4], [.5, -.4], [-.5, .4], [0, .4], [.5, .4]],
  [[-.5, -.4], [-.17, -.4], [.17, -.4], [.5, -.4], [-.5, .4], [-.17, .4], [.17, .4], [.5, .4]],
];
function spots() {
  const g = game();
  const out = new Map();
  const groups = new Map();
  for (const p of g.players) {
    if (p.bankrupt) continue;
    const pos = G.shown[p.id] ?? p.pos;
    const key = pos === 10 && p.jailed ? 'jail' : pos;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(p.id);
  }
  const c = cell();
  for (const [key, ids] of groups) {
    const pos = key === 'jail' ? 10 : key;
    const { side } = cellOf(pos);
    // across and along the square, in pixels
    const place = ([u, v]) => (side === 'l' || side === 'r' ? [v * c, u * c] : [u * c, v * c]);
    const shape = (pos % 10 === 0 && key !== 'jail' ? CORNER : LINEUP)[Math.min(ids.length, 8) - 1];
    ids.forEach((id, k) => {
      let [dx, dy] = place(shape[Math.min(k, shape.length - 1)]);
      if (key === 'jail') { dx = dx * .6 + c * .2; dy = dy * .6 - c * .2; }   // in the cell
      const { x, y } = tileCenter(pos);
      out.set(id, { x: x + dx, y: y + dy });
    });
  }
  return out;
}

// Put a token on its point. A token nudged aside for another one slides there; the walker
// itself jumps, because its counter is what makes the hop.
function put(el, x, y, slide = true) {
  const was = G.at.get(el.dataset.token);
  const to = `${x.toFixed(1)},${y.toFixed(1)}`;
  if (was === to) return;
  G.at.set(el.dataset.token, to);
  el.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px)`;
  if (slide && was && !document.hidden) {
    const [ox, oy] = was.split(',').map(Number);
    el.animate([{ transform: `translate(${ox}px, ${oy}px)` }, { transform: el.style.transform }], { duration: 150, easing: 'ease-out' }).finished.catch(() => {});
  }
}

const pointOf = el => { const at = G.at.get(el.dataset.token); return at ? at.split(',').map(Number) : null; };

function placeTokens({ walker = '', slide = true } = {}) {
  const g = game();
  if (!g) return;
  const live = new Set();
  for (const [id, at] of spots()) {
    live.add(id);
    const el = tokenEl(id);
    const m = sh.member(id);
    el.style.setProperty('--av', colorOf(id));
    tokenParts(el, id);
    const initial = esc([...(m?.name || '?')][0].toUpperCase());
    const body = $('.t-body', el);
    if (body.textContent !== initial) body.textContent = initial;
    el.classList.toggle('current', g.phase === 'play' && g.current === id);
    if (id !== walker) put(el, at.x, at.y, slide);
  }
  for (const [id, el] of G.tokens) if (!live.has(id)) { el.remove(); G.tokens.delete(id); G.at.delete(id); }
}

// ---------------- hops and flights ----------------

const LAND = .62;            // the share of a hop after which the counter touches down

// Reduced motion: the same journey in a straight line.
function slide(el, dx, dy, ms) {
  const [shadow, body] = el.children;
  const from = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
  return Promise.all([
    body.animate([{ transform: from }, { transform: 'none' }], { duration: ms, easing: 'ease-out' }).finished,
    shadow.animate([{ transform: from }, { transform: 'none' }], { duration: ms, easing: 'ease-out' }).finished,
  ]).catch(() => {});
}

// One hop: the counter leaves its square, lands on the next with a squash, and springs back.
// Its shadow stays on the ground, shrinking while the counter is in the air.
function hopAnim(el, dx, dy, lift, ms) {
  const [shadow, body] = el.children;
  const frames = [];
  const shade = [];
  const N = 6;
  for (let i = 0; i <= N; i++) {
    const p = i / N;
    const up = Math.sin(Math.PI * p);
    frames.push({
      transform: `translate(${(dx * (1 - p)).toFixed(1)}px, ${(dy * (1 - p) - up * lift).toFixed(1)}px) scale(${(1 + .08 * up).toFixed(3)}, ${(1 + .14 * up).toFixed(3)})`,
      offset: +(p * LAND).toFixed(3), easing: 'linear',
    });
    shade.push({
      transform: `translate(${(dx * (1 - p)).toFixed(1)}px, ${(dy * (1 - p)).toFixed(1)}px) scale(${(1 - .4 * up).toFixed(3)})`,
      opacity: +(.3 - .16 * up).toFixed(3), offset: +(p * LAND).toFixed(3), easing: 'linear',
    });
  }
  frames.push({ transform: 'translate(0, 0) scale(1.2, .74)', offset: LAND + .1, easing: 'ease-out' });
  frames.push({ transform: 'translate(0, 0) scale(.94, 1.08)', offset: LAND + .24, easing: 'ease-in-out' });
  frames.push({ transform: 'none', offset: 1 });
  shade.push({ transform: 'scale(1.25)', opacity: '.36', offset: LAND + .1 });
  shade.push({ transform: 'none', opacity: '.3', offset: 1 });
  return Promise.all([
    body.animate(frames, { duration: ms, easing: 'linear' }).finished,
    shadow.animate(shade, { duration: ms, easing: 'linear' }).finished,
  ]).catch(() => {});
}

// "Go directly to Jail": a long, high arc across the board, landing hard.
function flyAnim(el, dx, dy, lift, ms) {
  const [shadow, body] = el.children;
  const frames = [];
  const shade = [];
  const N = 8;
  for (let i = 0; i <= N; i++) {
    const p = i / N;
    const up = Math.sin(Math.PI * p);
    frames.push({
      transform: `translate(${(dx * (1 - p)).toFixed(1)}px, ${(dy * (1 - p) - up * lift).toFixed(1)}px) scale(${(1 + .45 * up).toFixed(3)})`,
      offset: +(p * .84).toFixed(3), easing: 'linear',
    });
    shade.push({
      transform: `translate(${(dx * (1 - p)).toFixed(1)}px, ${(dy * (1 - p)).toFixed(1)}px) scale(${(1 - .7 * up).toFixed(3)})`,
      opacity: +(.3 - .22 * up).toFixed(3), offset: +(p * .84).toFixed(3), easing: 'linear',
    });
  }
  frames.push({ transform: 'translate(0, 0) scale(1.4, .6)', offset: .9, easing: 'ease-out' });
  frames.push({ transform: 'none', offset: 1 });
  shade.push({ transform: 'scale(1.4)', opacity: '.4', offset: .9 });
  shade.push({ transform: 'none', opacity: '.3', offset: 1 });
  return Promise.all([
    body.animate(frames, { duration: ms, easing: 'linear' }).finished,
    shadow.animate(shade, { duration: ms, easing: 'linear' }).finished,
  ]).catch(() => {});
}

const tokenAnchor = id => G.tokens.get(id) || $(`#players [data-pid="${id}"]`) || null;
const boardRect = () => $('#board').getBoundingClientRect();

// The square something just happened to: one ring, one shower of sparks, then still.
function pingTile(i, color) {
  const el = $(`#board .tile[data-sq="${i}"]`);
  if (!el) return;
  el.classList.remove('ping');
  void el.offsetWidth;
  el.classList.add('ping');
  if (!fxOn()) return;
  const r = el.getBoundingClientRect();
  vfx.shockwave(r.left + r.width / 2, r.top + r.height / 2, color, { from: 5, to: cell() * 1.7, width: 4, life: .45, alpha: .8 });
  vfx.burst(r.left + r.width / 2, r.top + r.height / 2, ['#ffd23f', color, '#ffffff'], { n: 18, speed: 5, life: .7 });
}

const gain = (anchor, amount) => anchor && bubble(anchor, `+${money(amount)}`, 'good');
const lose = (anchor, amount) => anchor && bubble(anchor, `−${money(amount)}`, 'bad');

// A token goes to a square: one hop per square when it walks, an arc when a card sends it.
// `bonus` is the salary for passing GO, said as the token goes by. Resolves once it has landed.
async function goTo(ev, bonus) {
  const id = ev.player;
  const el = tokenEl(id);
  const steps = ev.forward ? (ev.to - ev.from + 40) % 40 : 0;
  const how = travel();
  let from = pointOf(el);
  const paid = () => {
    if (!bonus || G.shown[id] !== 0) return;
    gain(el, bonus.amount);
    if (id === me()) sfx.coin();
    bonus = null;
  };
  // The box goes to the square at once; the counter inside it makes the journey from where it
  // stood (`from`), and lands where the box is.
  const leg = async (at, ms, kind) => {
    if (!at) return;
    put(el, at.x, at.y, false);
    const dx = from ? from[0] - at.x : 0;
    const dy = from ? from[1] - at.y : 0;
    if (dx || dy) {
      if (how === 'calm') await slide(el, dx, dy, kind === 'fly' ? 240 : 130);
      else await (kind === 'fly' ? flyAnim(el, dx, dy, cell() * 1.3, ms) : hopAnim(el, dx, dy, cell() * .45, ms));
    }
    from = [at.x, at.y];
  };
  el.classList.add('walking');
  try {
    if (steps > 0 && steps <= 12 && how !== 'still') {
      const quick = G.pending > 5;   // much waiting: shorter hops
      for (let k = 1; k <= steps; k++) {
        G.shown[id] = (ev.from + k) % 40;
        const at = spots().get(id);
        placeTokens({ walker: id });
        await leg(at, quick ? 95 : 165, 'hop');
        sfx.step(k === steps);
        paid();
      }
    } else {
      G.shown[id] = ev.to;
      const at = spots().get(id);
      placeTokens({ walker: id });
      if (how === 'full') sfx.whoosh();
      await leg(at, 640, 'fly');
      paid();
    }
  } finally {
    el.classList.remove('walking');
    if (how !== 'still') {
      const dest = $(`#board .tile[data-sq="${ev.to}"]`);
      if (dest) {
        dest.style.setProperty('--land-c', colorOf(id));
        dest.classList.remove('landed');
        void dest.offsetWidth;
        dest.classList.add('landed');
      }
    }
  }
}

// ================================================================
// dice and cards
// ================================================================

const PIPS = { 1: [5], 2: [3, 7], 3: [3, 5, 7], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
const dieHtml = n => Array.from({ length: 9 }, (_, k) => `<i${PIPS[n]?.includes(k + 1) ? ' class="on"' : ''}></i>`).join('');

function setFaces(d) {
  $$('#dice .die').forEach((el, k) => { el.innerHTML = dieHtml(d?.[k] || 0); });
  $('#dice').setAttribute('aria-label', d ? t('dice.ariaValue', { a: d[0], b: d[1] }) : t('dice.aria'));
}

// The dice tumble and settle on what was rolled. Resolves once they have.
function rollDice(d) {
  const dice = $$('#dice .die');
  const how = travel();
  if (how === 'still') { setFaces(d); return Promise.resolve(); }
  sfx.dice();
  G.rolling = true;
  const full = how === 'full' && G.pending < 8;
  const ms = full ? 460 : 220;
  let swaps = 0;
  const spin = setInterval(() => {
    if (++swaps > 6) return clearInterval(spin);
    setFaces([1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6)]);
  }, full ? 62 : 90);
  const done = () => {
    clearInterval(spin);
    setFaces(d);
    G.rolling = false;
    if (d[0] === d[1] && fxOn()) {
      const diceBox = $('#dice');
      diceBox.classList.remove('doubles');
      void diceBox.offsetWidth;
      diceBox.classList.add('doubles');
      const r = diceBox.getBoundingClientRect();
      vfx.shockwave(r.left + r.width / 2, r.top + r.height / 2, '#ffcc00', { from: 12, to: r.width * 1.15, width: 4, life: .5, alpha: .85 });
    }
  };
  if (!full) return new Promise(resolve => setTimeout(() => { done(); resolve(); }, ms));
  const frames = [
    { transform: 'translate(0, 0) rotate(0deg) scale(1)', offset: 0 },
    { transform: 'translate(-6px, -18px) rotate(-175deg) scale(1.18)', offset: .34 },
    { transform: 'translate(5px, -9px) rotate(-325deg) scale(.98)', offset: .64 },
    { transform: 'translate(0, 0) rotate(-360deg) scale(1.12, .88)', offset: .82 },
    { transform: 'translate(0, -3px) rotate(-360deg) scale(.96, 1.05)', offset: .92 },
    { transform: 'translate(0, 0) rotate(-360deg) scale(1)', offset: 1 },
  ];
  return Promise.all(dice.map((el, i) => el.animate(frames, { duration: ms + 60, delay: i * 45, easing: 'ease-out' }).finished.catch(() => {}))).then(done);
}

function hideCard() {
  clearTimeout(G.cardTimer);
  $('#card-pop').classList.add('hidden');
}

// A Chance or Community Chest card is read in the middle of the board. Resolves once it has
// been up long enough to be read; it stays a while longer, until it is tapped.
async function showCard(ev) {
  const pop = $('#card-pop');
  clearTimeout(G.cardTimer);
  const deckEl = $(`.deck.${ev.deck}`);
  if (deckEl && fxOn()) {
    deckEl.classList.remove('drawing');
    void deckEl.offsetWidth;
    deckEl.classList.add('drawing');
  }
  pop.className = 'card-pop hidden';
  pop.innerHTML = `<div class="cp-head">${esc(t(ev.deck === 'chance' ? 'deck.chance' : 'deck.chest'))}</div>
    <p>${esc(t(`${ev.deck}.${ev.card}`))}</p><small>${esc(sh.nameOf(ev.player, false))}</small>`;
  void pop.offsetWidth;
  pop.className = `card-pop ${ev.deck}`;
  sfx.card();
  // less long when it is my move to make: the card covers the buttons
  G.cardTimer = setTimeout(hideCard, game()?.actor === me() ? 3400 : 5200);
  if (travel() !== 'still') await sleep(1700);
}

// ================================================================
// what happens at the table, one thing after the other
// ================================================================
// Rolls, walks and cards play in order, even when several events arrive at once. A new game
// or a hidden tab drops whatever is queued.

function dropQueue() {
  G.gen++;
  G.pending = 0;
  G.chain = Promise.resolve();
  G.rolling = false;
}

// Everyone stands where the server says they do
function syncTokens() {
  const g = game();
  if (!g) return;
  for (const p of g.players) G.shown[p.id] = p.pos;
  placeTokens({ slide: false });
}

function play(events) {
  const gen = G.gen;
  const g = game();
  const target = Object.fromEntries(g.players.map(p => [p.id, p.pos]));
  const skip = new Set();
  G.pending += events.length;
  events.forEach((ev, i) => {
    // the salary for passing GO follows the move that earned it: it is said on the way
    let bonus = null;
    const next = events[i + 1];
    if (ev.type === 'move' && ev.forward && next?.type === 'collect' && next.reason === 'go' && next.player === ev.player) {
      bonus = next;
      skip.add(i + 1);
    }
    G.chain = G.chain.then(async () => {
      G.pending--;
      if (gen !== G.gen || skip.has(i)) return;
      try { await animateEvent(ev, bonus, { prev: events[i - 1], next: events[i + 1] }); } catch (err) { console.warn(err); }
    });
  });
  // end exactly where the server says
  G.chain = G.chain.then(() => {
    if (gen !== G.gen) return;
    for (const [id, pos] of Object.entries(target)) G.shown[id] = pos;
    placeTokens({ slide: false });
  });
}

// `around` says what comes just before and just after in the same batch of events.
async function animateEvent(ev, bonus, around = {}) {
  if (!game()) return;
  const mine = ev.player === me();
  // a bill that will become a debt is said by the debt, not as if it had been paid
  const unpaid = around.next?.type === 'debt' && around.next.player === ev.player;
  switch (ev.type) {
    case 'roll':
      if (ev.forRent) return;
      await rollDice(ev.dice);
      if (ev.dice[0] === ev.dice[1]) bubble(tokenAnchor(ev.player), t('bubble.doubles'), 'good');
      return;
    case 'move': await goTo(ev, bonus); return;
    case 'card': await showCard(ev); return;
    case 'collect': gain(tokenAnchor(ev.player), ev.amount); if (mine) sfx.coin(); return;
    case 'buy': case 'auctionWon': sfx.buy(); pingTile(ev.square, colorOf(ev.player)); return;
    case 'rent': {
      if (mine && unpaid) { sh.toast(t('toast.owedRent', { amount: money(ev.amount), name: sh.nameOf(ev.owner, false), square: sqName(ev.square) }), 'error', 4000); return; }
      lose(tokenAnchor(ev.player), ev.amount);
      setTimeout(() => gain(tokenAnchor(ev.owner), ev.amount), 350);
      if (mine) {
        sh.toast(t('toast.paidRent', { amount: money(ev.amount), name: sh.nameOf(ev.owner, false), square: sqName(ev.square) }), 'info', 3500);
        sfx.cash();
        if (fxOn()) vfx.shake($('#center-panel'), .6);
      } else if (ev.owner === me()) {
        sh.toast(t('toast.gotRent', { amount: money(ev.amount), name: sh.nameOf(ev.player, false), square: sqName(ev.square) }), 'good', 3500);
        sfx.cash();
      }
      return;
    }
    case 'tax': if (!unpaid) lose(tokenAnchor(ev.player), ev.amount); if (mine) sfx.cash(); return;
    case 'jail': sfx.jail(); await goTo({ ...ev, to: 10, forward: false }, null); bubble(tokenAnchor(ev.player), t('bubble.jail'), 'bad'); return;
    case 'speeding': bubble(tokenAnchor(ev.player), t('bubble.speeding'), 'bad'); return;
    case 'jailFree': bubble(tokenAnchor(ev.player), t('bubble.free'), 'good'); return;
    case 'build': case 'sell': sfx.build(); pingTile(ev.square, colorOf(ev.player)); return;
    case 'mortgage': case 'unmortgage': if (mine) sfx.coin(); return;
    case 'auction': sfx.gavel(); pingTile(ev.square, '#8a8a8a'); return;
    // a bid is shown where you are looking: over the top bid while the auction sheet is open,
    // else on the bidder's cash (the list is behind the sheet, and its label would land on the buttons)
    case 'bid': sfx.tick(); bubble($('#modal-auction:not(.hidden) .auction-high') || $(`#players [data-pid="${ev.player}"] .pl-cash`), money(ev.amount)); return;
    case 'debt':
      if (mine) {
        sfx.error();
        vibrate([60, 40, 60]);
        // after a rent, that already said the amount and to whom
        if (!(around.prev?.type === 'rent' && around.prev.player === ev.player)) sh.toast(t('toast.debt', { amount: money(ev.amount) }), 'error', 4000);
      }
      return;
    case 'paid':
      lose(tokenAnchor(ev.player), ev.amount);
      if (ev.to && ev.to !== 'pot') gain(tokenAnchor(ev.to), ev.amount);
      if (mine) sfx.cash();
      return;
    case 'bankrupt':
      if (mine) sfx.lose();
      sh.toast(t('toast.bankrupt', { name: sh.nameOf(ev.player, false) }), 'error', 4000);
      return;
    case 'tradeOffer': if (ev.target === me()) { sfx.turn(); vibrate(80); } return;
    case 'tradeDone': sfx.buy(); sh.toast(t('toast.tradeDone', { a: sh.nameOf(ev.player, false), b: sh.nameOf(ev.target, false) }), 'good'); return;
    case 'tradeDeclined': if (ev.target === me()) sh.toast(t('toast.tradeDeclined', { name: sh.nameOf(ev.player, false) }), 'info'); return;
    case 'turn':
      if (mine) {
        sfx.turn();
        vibrate(50);
        if (document.hidden) document.title = t('title.yourTurn');
      }
      return;
    case 'timeout': if (mine) sh.toast(t('toast.timeout'), 'info'); return;
    case 'gameOver': {
      if (ev.winner === me()) {
        sfx.win();
        if (fxOn()) { vfx.shout(t('fx.youWin'), { color: '#ffd23f', glow: '#ffd23f', at: boardRect() }); vfx.confetti(5000); vfx.fireworks(3500); }
      } else {
        sfx.lose();
        if (fxOn() && ev.winner) vfx.shout(t('fx.winner', { name: sh.nameOf(ev.winner, false) }), { size: .55, at: boardRect() });
      }
      return;
    }
    default: return;
  }
}

function describe(ev) {
  const name = id => esc(sh.nameOf(id, false));
  const p = {
    name: name(ev.player),
    target: ev.target ? name(ev.target) : '',
    owner: ev.owner ? name(ev.owner) : '',
    square: ev.square != null ? esc(sqName(ev.square)) : '',
    to: typeof ev.to === 'number' ? esc(sqName(ev.to)) : ev.to === 'pot' ? esc(t('thePot')) : ev.to ? name(ev.to) : esc(t('theBank')),
    amount: (ev.amount ?? ev.price) != null ? money(ev.amount ?? ev.price) : '',
    dice: ev.dice ? ev.dice.join(' + ') : '',
    total: ev.dice ? ev.dice[0] + ev.dice[1] : 0,
    card: ev.card != null ? esc(t(`${ev.deck}.${ev.card}`)) : '',
    deck: ev.deck ? esc(t(ev.deck === 'chance' ? 'deck.chance' : 'deck.chest')) : '',
    houses: ev.houses,
    reason: ev.reason,
    how: ev.how,
    tries: ev.tries,
    heir: Boolean(ev.to),
    winner: ev.winner ? (ev.winner === me() ? esc(t('you')) : name(ev.winner)) : '',
    me: ev.player === me(),
  };
  const key = `ev.${ev.type}`;
  return has(key) ? t(key, p) : null;
}

// What's worth a line in the middle of the board (the log has everything).
const STORY = new Set(['roll', 'buy', 'decline', 'rent', 'tax', 'card', 'jail', 'jailFree', 'speeding', 'auction', 'auctionWon', 'build', 'sell', 'mortgage', 'paid', 'bankrupt', 'tradeOffer', 'tradeDone', 'collect']);
const MARK = { auction: 'gavel', auctionNone: 'gavel', gameOver: 'trophy' };

function renderStory() {
  const html = G.story.map(s => `<li>${s.dot ? `<i class="dot" style="--pc:${s.dot}"></i>` : s.mark ? gi(s.mark) : ''}<span>${s.html}</span></li>`).join('');
  setHtml($('#story'), html);
}

function logEvent(ev, keep = true) {
  if (keep) {
    G.logEvents.push(ev);
    if (G.logEvents.length > 300) G.logEvents.shift();
  }
  const text = describe(ev);
  if (!text) return;
  if (STORY.has(ev.type) && !ev.forRent) {
    G.story.push({ seq: ev.seq, html: text, dot: ev.player ? colorOf(ev.player) : '', mark: MARK[ev.type] || '' });
    if (G.story.length > 4) G.story.shift();
    renderStory();
  }
  sh.logLine(text, ev.player ? { dot: colorOf(ev.player) } : { mark: MARK[ev.type] ? gi(MARK[ev.type]) : '' });
}

// ================================================================
// game rendering
// ================================================================

function forget() {
  Object.assign(G, { gameId: null, lastSeq: 0, logEvents: [], story: [], shown: {}, deed: null, sheet: null, trade: null, auctionSeen: null, offerSeen: null, resultsKey: null, boardSig: '', prevHouses: null, prevCash: new Map() });
  G.tokens.forEach(el => el.remove());
  G.tokens.clear();
  G.at.clear();
  hideCard();
  for (const id of ['story', 'players', 'my-props', 'side-info', 'acts']) document.getElementById(id).innerHTML = '';
  setText($('#my-cash'), '');
}

function renderState(s) {
  const g = s.game;
  // another room (or the same one joined again): nothing of the old game carries over
  if (sh.session !== G.room) {
    G.room = sh.session;
    forget();
    sh.clearLog();
  }
  if (!g) {
    if (G.gameId) {
      dropQueue();
      forget();
      for (const m of ['results', 'deed', 'player', 'auction', 'trade', 'offer', 'intro']) sh.closeModal(m);
    }
    return;
  }

  const boot = sh.app.booting;   // the first state after (re)connecting plays nothing
  const fresh = G.gameId !== g.id;
  if (fresh) {
    G.gameId = g.id;
    G.lastSeq = 0;
    if (!boot) { G.logEvents = []; sh.clearLog(); }
    G.story = [];
    $('#story').innerHTML = '';
    G.resultsKey = null;
    G.auctionSeen = G.offerSeen = null;
    for (const m of ['results', 'auction', 'trade', 'offer']) sh.closeModal(m);
    if (G.deed !== null && g.owner[G.deed] !== me()) sh.closeModal('deed');
  }
  renderGame(s, g, boot, fresh);
}

function renderGame(s, g, boot, fresh) {
  const news = g.events.filter(e => e.seq > G.lastSeq);
  G.lastSeq = Math.max(G.lastSeq, ...g.events.map(e => e.seq), 0);
  for (const ev of news) logEvent(ev);

  if (boot || fresh || document.hidden) {
    // the board as it is
    dropQueue();
    hideCard();
    syncTokens();
    setFaces(g.dice);
    // what happened while the page was hidden: only what is said to me
    for (const ev of news) if (ev.type === 'turn' && ev.player === me() && document.hidden) document.title = t('title.yourTurn');
  } else play(news);

  renderBoard(g);
  renderPlayers(g);
  renderMine(g);
  renderSideInfo(g);
  renderCenter(g);
  renderAuction(g);
  renderOffer(g);
  if (G.deed !== null && sh.isOpen('deed')) renderDeed(G.deed);
  if (G.sheet && sh.isOpen('player')) renderSheet(G.sheet);
  if (sh.isOpen('trade')) renderTradeComposer();
  startTimer();
  maybeShowResults(g, boot);
  if (document.hidden) document.title = g.actor === me() && g.phase === 'play' ? t('title.yourTurn') : t('title.page');
  if (fresh && !boot && inGame() && !store.get('mono.introSeen', false)) {
    store.set('mono.introSeen', true);
    showIntro();
  }
}

// A quiet redraw (nothing replays): after the language changed
function redraw() {
  const s = sh.state;
  if (!s?.game) return;
  const was = sh.app.booting;
  sh.app.booting = true;
  renderState(s);
  sh.app.booting = was;
}

// ---------------- the middle of the board ----------------

const debtTo = d => (d.to ? sh.nameOf(d.to) : t('theBank'));

function stepText(g) {
  const cur = g.current;
  const meP = playerOf(me());
  if (g.debt) return t(g.debt.player === me() ? 'status.youOwe' : 'status.owes', { name: sh.nameOf(g.debt.player, false), amount: money(g.debt.amount), to: debtTo(g.debt) });
  if (g.auction) return t('status.auction', { square: sqName(g.auction.square) });
  if (cur === me()) {
    if (g.step === 'roll') return meP.jailed ? t('status.jailChoice', { n: meP.jailTurns + 1 }) : t('status.yourRoll');
    if (g.step === 'buy') return t('status.youLanded', { square: sqName(g.offer) });
    return t('status.youDone');
  }
  if (g.step === 'buy') return t('status.deciding', { name: sh.nameOf(cur, false), square: sqName(g.offer) });
  return t(g.step === 'roll' ? 'status.rolling' : 'status.finishing', { name: sh.nameOf(cur, false) });
}

// One sentence on what the choice in front of you means. Returns HTML.
function explain(g) {
  const meP = playerOf(me());
  if (!meP || meP.bankrupt) return esc(t('explain.watching'));
  if (g.debt) {
    if (g.debt.player !== me()) return esc(t('explain.wait', { name: sh.nameOf(g.debt.player, false) }));
    // what to do comes first
    return g.debt.canCover === false ? `<b>${esc(t('hint.debtHopeless'))}</b>` : esc(t('hint.debt'));
  }
  if (g.auction) return esc(t('explain.auction'));
  if (g.current !== me()) return esc(t('explain.wait', { name: sh.nameOf(g.current, false) }));
  if (g.step === 'roll') return esc(t(meP.jailed ? 'explain.jail' : g.doubles ? 'explain.doubles' : 'explain.roll'));
  if (g.step === 'buy') {
    const sq = SQ[g.offer];
    const rent = sq.type === 'street' ? money(sq.rents[0]) : sq.type === 'rail' ? money(25) : '';
    const why = t(`explain.buy.${sq.type}`, { square: sqName(g.offer), price: money(sq.price), rent });
    if (!g.canBuy) return `<b>${esc(t('hint.raise'))}</b> ${esc(why)}`;
    return `${esc(why)} ${esc(t(g.settings.auctions ? 'explain.orAuction' : 'explain.orSkip'))}`;
  }
  const canBuild = Object.values(GROUP_SQ).some(list => SQ[list[0]].type === 'street' && list.every(i => g.owner[i] === me()) && list.some(i => g.houses[i] < 5));
  return esc(t(canBuild ? 'explain.doneBuild' : 'explain.done'));
}

// a button of the middle of the board: its mark, then its words
function btn(act, label, { cls = '', disabled = false, mark = '', title = '' } = {}) {
  return `<button class="btn ${cls}" type="button" data-act="${act}"${disabled ? ' disabled' : ''}${title ? ` title="${esc(title)}"` : ''}>${mark ? markOf(mark) : ''}<span>${esc(label)}</span></button>`;
}

function renderCenter(g) {
  const meP = playerOf(me());
  const playing = g.phase === 'play';
  const cur = g.current;
  const mineTurn = playing && cur === me();

  const line = playing && cur ? `<i class="dot" style="--pc:${colorOf(cur)}"></i><span>${esc(cur === me() ? t('turn.yours') : t('turn.theirs', { name: sh.nameOf(cur, false) }))}</span>` : esc(t('turn.over'));
  const lineEl = $('#turn-line');
  if (lineEl.dataset.html !== line) { lineEl.dataset.html = line; lineEl.innerHTML = line; }

  const statusEl = $('#status');
  const status = playing ? stepText(g) : (g.winner ? t('status.winner', { name: sh.nameOf(g.winner, false) }) : '');
  // someone else is playing: the main line is what they are doing, said quietly
  statusEl.classList.toggle('quiet', playing && g.actor !== me());
  setText(statusEl, status);
  // the same advice goes to both places that can show it: the middle of the board, and the
  // line under it. Only one is on screen (css says which)
  const why = playing ? explain(g) : '';
  for (const el of [$('#explain'), $('#hint')]) {
    if (el.dataset.html !== why) { el.dataset.html = why; el.innerHTML = why; }
  }

  // what can be done now: the main thing first and wide, the rest side by side
  const main = [];
  const rest = [];
  const lead = { cls: 'primary' };
  if (!playing) main.push(btn('results', t('btn.results'), { ...lead, mark: 'trophy' }));
  else if (g.debt?.player === me()) {
    // nothing left to sell or mortgage: there is one thing left to do
    if (g.debt.canCover === false) main.push(btn('bankrupt', t('btn.bankrupt'), { cls: 'danger' }));
    else {
      main.push(btn('payDebt', t('btn.pay', { amount: money(g.debt.amount) }), { ...lead, disabled: meP.cash < g.debt.amount }));
      rest.push(btn('bankrupt', t('btn.bankrupt'), { cls: 'danger' }));
    }
  } else if (g.auction) {
    if (meP && !meP.bankrupt && !g.auction.out.includes(me())) main.push(btn('openAuction', t('btn.openAuction'), { ...lead, mark: 'gavel' }));
  } else if (mineTurn && !g.debt) {
    if (g.canRoll) main.push(btn('roll', t(meP.jailed ? 'btn.rollDoubles' : 'btn.roll'), { ...lead, mark: 'dice' }));
    if (g.canUseCard) rest.push(btn('jailCard', t('btn.useCard'), { mark: 'ticket' }));
    if (g.canPayJail) rest.push(btn('payJail', t('btn.payJail', { amount: money(50) })));
    if (g.step === 'buy') {
      main.push(btn('buy', t('btn.buy', { amount: money(SQ[g.offer].price) }), { ...lead, disabled: !g.canBuy }));
      rest.push(btn('decline', t(g.settings.auctions ? 'btn.auction' : 'btn.skip')));
      rest.push(btn('deed', t('btn.deed'), { cls: 'ghost' }));
    }
    if (g.canEnd) main.push(btn('endTurn', t('btn.endTurn'), lead));
  }
  const tr = g.trade;
  if (tr && tr.from === me()) rest.push(btn('tradeCancel', t('btn.cancelOffer'), { cls: 'ghost' }));
  else if (tr && tr.to === me()) rest.push(btn('openOffer', t('btn.seeOffer', { name: sh.nameOf(tr.from, false) }), { cls: 'on', mark: 'swap' }));
  setHtml($('#acts'), [...main, ...rest].join(''));

  $('#center-panel').classList.toggle('my-turn', mineTurn);
}

// ---------------- under the board ----------------

function renderPlayers(g) {
  const html = g.players.map(p => {
    const m = sh.member(p.id);
    const props = g.owner.map((o, i) => (o === p.id ? i : -1)).filter(i => i >= 0);
    const chips = props.map(i => `<i class="sw${g.mortgaged[i] ? ' mort' : ''}" style="--g:${hexOfGroup(groupOf(i))}"></i>`).join('');
    const tags = [
      p.id === me() ? `<span class="tag you">${esc(t('tag.you'))}</span>` : '',
      p.jailed ? `<span class="tag">${icon('lock')}${esc(t('tag.jail'))}</span>` : '',
      p.jailCards ? `<span class="tag" title="${esc(t('tag.jailCard'))}">${gi('ticket')}×${p.jailCards}</span>` : '',
      p.bankrupt ? `<span class="tag off">${esc(t('tag.bankrupt'))}</span>` : '',
      m && !m.connected && !m.isBot ? `<span class="tag off">${esc(t('tag.away'))}</span>` : '',
      sh.voiceTag(m),
    ].join('');
    const where = p.bankrupt || p.jailed ? '' : esc(t('where.on', { square: sqName(p.pos) }));
    return `<button class="pl${g.phase === 'play' && g.current === p.id ? ' current' : ''}${p.bankrupt ? ' out' : ''}" type="button" data-pid="${p.id}">
      ${avatarHtml(m)}
      <span class="pl-name"><b>${esc(m?.name ?? '?')}</b>${tags}</span>
      <span class="pl-cash">${p.bankrupt ? '' : money(p.cash)}${p.bankrupt ? '' : `<small>${esc(t('worth', { amount: money(p.worth) }))}</small>`}</span>
      <span class="pl-where">${p.jailed ? `${icon('lock')}${esc(t('where.jail'))}` : where}</span>
      <span class="pl-props">${chips}</span>
    </button>`;
  }).join('');
  setHtml($('#players'), html);
  for (const p of g.players) {
    const row = $(`#players [data-pid="${p.id}"]`);
    if (sh.voice.isSpeaking(p.id)) row?.setAttribute('data-speaking', '');
    const was = G.prevCash.get(p.id);
    if (was !== undefined && was !== p.cash && !p.bankrupt && fxOn()) {
      const cashEl = row?.querySelector('.pl-cash');
      if (cashEl) {
        const cls = p.cash > was ? 'cash-up' : 'cash-down';
        cashEl.classList.remove('cash-up', 'cash-down');
        void cashEl.offsetWidth;
        cashEl.classList.add(cls);
      }
    }
    G.prevCash.set(p.id, p.cash);
  }
  // the trade button is there when a trade is possible
  $('#btn-trade').classList.toggle('hidden', !canTrade());
}

const chipHtml = (i, g) => `<button class="pchip${g.mortgaged[i] ? ' mort' : ''}" type="button" data-deed="${i}">
  <span class="pc-name">${esc(sqName(i))}</span>
  <span class="pc-bld">${g.houses[i] ? bldHtml(g.houses[i]) : ''}${g.mortgaged[i] ? `<em>${esc(t('deed.mortgagedShort'))}</em>` : ''}</span></button>`;

// The properties of one colour, as a rack: the colour on top, the streets under it
function groupHtml(gr, list, g) {
  const total = GROUP_SQ[gr].length;
  const full = list.length === total;
  const street = SQ[list[0]].type === 'street';
  return `<div class="group g-${gr}">
    <div class="g-band"><span>${list.length} / ${total}</span>${full ? `<span>${street ? `<span class="tag">${esc(t('side.canBuild'))}</span>` : esc(t('side.allOf'))}</span>` : ''}</div>
    <div class="g-props">${list.map(i => chipHtml(i, g)).join('')}</div>
  </div>`;
}

const propsOf = (g, id) => g.owner.map((o, i) => (o === id ? i : -1)).filter(i => i >= 0);

function renderMine(g) {
  const meP = playerOf(me());
  const mine = propsOf(g, me());
  setText($('#my-cash'), meP && !meP.bankrupt ? money(meP.cash) : '');
  if (!mine.length) {
    setHtml($('#my-props'), `<p class="empty-props">${gi('house')}${esc(t(meP && !meP.bankrupt ? 'side.noProps' : 'side.watching'))}</p>`);
    return;
  }
  const groups = new Map();
  for (const i of mine) {
    const gr = groupOf(i);
    if (!groups.has(gr)) groups.set(gr, []);
    groups.get(gr).push(i);
  }
  setHtml($('#my-props'), [...groups].map(([gr, list]) => groupHtml(gr, list, g)).join(''));
}

function renderSideInfo(g) {
  const bits = [
    `<li>${HOUSE}${esc(t('side.houses', { n: g.bank.houses }))}</li>`,
    `<li>${HOTEL}${esc(t('side.hotels', { n: g.bank.hotels }))}</li>`,
  ];
  if (g.settings.freeParking) bits.push(`<li>${gi('coins')}${esc(t('side.pot', { amount: money(g.pot) }))}</li>`);
  if (g.trade) bits.push(`<li>${icon('swap')}${esc(t('side.trading', { a: sh.nameOf(g.trade.from, false), b: sh.nameOf(g.trade.to, false) }))}</li>`);
  setHtml($('#side-info'), bits.join(''));
}

// ---------------- clocks ----------------

function startTimer() {
  cancelAnimationFrame(G.timerRaf);
  const tick = () => {
    const g = game();
    if (!g || document.body.dataset.screen !== 'game') return;   // the loop ends with the game
    const bar = $('#timer');
    const limit = g.settings.turnTimer;
    if (g.phase === 'play' && limit && g.actor && !g.auction) {
      const left = Math.max(0, g.turnStartedAt + limit * 1000 - now());
      bar.classList.remove('hidden');
      bar.firstElementChild.style.width = `${(left / (limit * 1000)) * 100}%`;
      bar.classList.toggle('low', left < 8000);
      const sec = Math.ceil(left / 1000);
      if (g.actor === me() && sec <= 5 && sec > 0 && sec !== G.lastTickSec && !document.hidden) { G.lastTickSec = sec; sfx.tick(); }
    } else { bar.classList.add('hidden'); G.lastTickSec = -1; }
    if (g.auction) {
      const left = Math.max(0, g.auction.endsAt - now());
      const el = $('#auction-clock');
      if (el) {
        el.firstElementChild.style.width = `${Math.min(100, (left / 10000) * 100)}%`;
        el.classList.toggle('low', left < 4000);
        const label = t('auction.aria', { n: Math.ceil(left / 1000) });
        if (el.dataset.left !== label) { el.dataset.left = label; el.setAttribute('aria-label', label); }
      }
    }
    // the game's own clock, in the top bar
    const clock = $('#g-round');
    if (g.phase === 'play' && g.endsAt) {
      const left = Math.max(0, g.endsAt - now());
      const text = t('clock.left', { time: `${Math.floor(left / 60000)}:${String(Math.floor((left % 60000) / 1000)).padStart(2, '0')}` });
      setHtml(clock, `${icon('clock')}${esc(left ? text : t('clock.lastTurn'))}`);
      clock.classList.toggle('low', left < 120000);
    } else { setHtml(clock, esc(g.phase === 'play' ? t('clock.noLimit') : '')); clock.classList.remove('low'); }
    G.timerRaf = requestAnimationFrame(tick);
  };
  G.timerRaf = requestAnimationFrame(tick);
}

// ================================================================
// the card of a square, and managing what is mine
// ================================================================

// `withStatus` leaves out the line about who owns it (an auction shows the card alone)
function deedHtml(i, withStatus = true) {
  const sq = SQ[i];
  const g = game();
  let rows = '';
  if (sq.type === 'street') {
    const r = sq.rents;
    rows = `
      <tr><td>${esc(t('deed.rent'))}</td><td>${money(r[0])}</td></tr>
      <tr><td>${esc(t('deed.withSet'))}</td><td>${money(r[0] * 2)}</td></tr>
      ${[1, 2, 3, 4].map(h => `<tr><td>${esc(t('deed.withHouses', { n: h }))}</td><td>${money(r[h])}</td></tr>`).join('')}
      <tr><td>${esc(t('deed.withHotel'))}</td><td>${money(r[5])}</td></tr>
      <tr class="sep"><td>${esc(t('deed.houseCost'))}</td><td>${money(sq.house)}</td></tr>`;
  } else if (sq.type === 'rail') {
    rows = [1, 2, 3, 4].map(n => `<tr><td>${esc(t('deed.rails', { n }))}</td><td>${money(25 * 2 ** (n - 1))}</td></tr>`).join('');
  } else {
    rows = `<tr><td colspan="2" class="deed-text">${esc(t('deed.util1'))}</td></tr><tr><td colspan="2" class="deed-text">${esc(t('deed.util2'))}</td></tr>`;
  }
  rows += `<tr class="sep"><td>${esc(t('deed.mortgage'))}</td><td>${money(mortgageValue(i))}</td></tr>`;
  const owner = g?.owner[i];
  let status;
  if (owner) {
    status = `<p class="deed-owner">${avatarHtml(sh.member(owner))}${esc(t('deed.ownedBy', { name: sh.nameOf(owner) }))}
      ${g.houses[i] ? `<span class="pc-bld">${bldHtml(g.houses[i])}</span>` : ''}${g.mortgaged[i] ? `<span class="tag bad">${esc(t('deed.mortgaged'))}</span>` : ''}</p>`;
  } else status = `<p class="deed-owner muted">${esc(t('deed.forSale', { amount: money(sq.price) }))}</p>`;
  return `<div class="deed g-${sq.group}">
    <div class="deed-head"><small>${esc(t(sq.type === 'street' ? 'deed.title' : 'deed.titlePlain'))}</small><b>${sq.type !== 'street' ? gi(sqIcon(sq)) : ''}${esc(sqName(i))}</b></div>
    <table>${rows}</table>
  </div>${withStatus ? status : ''}`;
}

// What I may do with one of my properties right now (mirrors the server's rules).
function manageOptions(i) {
  const g = game();
  const sq = SQ[i];
  if (!g || g.phase !== 'play' || g.owner[i] !== me()) return [];
  const meP = playerOf(me());
  const busy = Boolean(g.auction);
  const owed = g.debt?.player === me();
  const group = GROUP_SQ[sq.group];
  const opts = [];
  if (sq.type === 'street') {
    const full = group.every(j => g.owner[j] === me());
    const anyMort = group.some(j => g.mortgaged[j]);
    const h = g.houses[i];
    const minH = Math.min(...group.map(j => g.houses[j]));
    const maxH = Math.max(...group.map(j => g.houses[j]));
    let why = '';
    if (!full) why = t('err.needGroup');
    else if (anyMort) why = t('err.groupMortgaged');
    else if (h >= 5) why = t('err.maxBuilt');
    else if (h > minH) why = t('err.buildEvenly');
    else if (h === 4 ? g.bank.hotels < 1 : g.bank.houses < 1) why = t(h === 4 ? 'err.noHotelsLeft' : 'err.noHousesLeft');
    else if (meP.cash < sq.house) why = t('err.cantAfford');
    else if (owed) why = t('hint.payFirst');
    if (full) opts.push({ action: 'build', label: t(h === 4 ? 'deed.buildHotel' : 'deed.build', { amount: money(sq.house) }), why: busy ? t('err.auctionRunning') : why, primary: true, mark: 'house' });
    if (h > 0) opts.push({ action: 'sell', label: t('deed.sell', { amount: money(sq.house / 2) }), why: busy ? t('err.auctionRunning') : h < maxH ? t('err.sellEvenly') : '' });
  }
  if (!g.mortgaged[i]) {
    const blocked = sq.type === 'street' && group.some(j => g.houses[j] > 0);
    opts.push({ action: 'mortgage', label: t('deed.doMortgage', { amount: money(mortgageValue(i)) }), why: busy ? t('err.auctionRunning') : blocked ? t('err.sellBuildingsFirst') : '' });
  } else {
    const cost = unmortgageCost(i);
    opts.push({ action: 'unmortgage', label: t('deed.unmortgage', { amount: money(cost) }), why: busy ? t('err.auctionRunning') : owed ? t('hint.payFirst') : meP.cash < cost ? t('err.cantAfford') : '', primary: true });
  }
  return opts;
}

function renderDeed(i) {
  $('#modal-deed').setAttribute('aria-label', sqName(i));
  $('#deed-body').innerHTML = deedHtml(i);
  setHtml($('#deed-actions'), manageOptions(i).map(o => `<button class="btn${o.primary ? ' primary' : ''}" type="button" data-manage="${o.action}" data-sq="${i}"${o.why ? ' disabled' : ''}>${o.mark ? HOUSE : ''}${esc(o.label)}</button>${o.why ? `<p class="why">${esc(o.why)}</p>` : ''}`).join(''));
}

function openDeed(i) {
  if (SQ[i]?.price == null) return;
  G.deed = i;
  renderDeed(i);
  sh.openModal('deed');
}

// ================================================================
// another player
// ================================================================

function renderSheet(id) {
  const g = game();
  const p = playerOf(id);
  const m = sh.member(id);
  if (!g || !p) { sh.closeModal('player'); return; }
  const props = propsOf(g, id);
  const groups = new Map();
  for (const i of props) {
    const gr = groupOf(i);
    if (!groups.has(gr)) groups.set(gr, []);
    groups.get(gr).push(i);
  }
  $('#player-body').innerHTML = `
    <div class="sheet-head">${avatarHtml(m)}<div><h2>${esc(m?.name ?? '?')}</h2>
    <p><b>${p.bankrupt ? '' : money(p.cash)}</b><span>${esc(t('worth', { amount: money(p.worth) }))}</span>${p.jailed ? `<span class="tag">${icon('lock')}${esc(t('tag.jail'))}</span>` : ''}${p.jailCards ? `<span class="tag">${gi('ticket')}×${p.jailCards}</span>` : ''}${p.bankrupt ? `<span class="tag off">${esc(t('tag.bankrupt'))}</span>` : ''}</p></div></div>
    <div class="sheet-props">${props.length ? [...groups].map(([gr, list]) => groupHtml(gr, list, g)).join('') : `<p class="empty-props">${esc(t('side.noPropsThem'))}</p>`}</div>`;
  const tradeBtn = $('#btn-trade-with');
  const tradeable = canTrade() && id !== me() && !p.bankrupt;
  tradeBtn.classList.toggle('hidden', !tradeable);
  tradeBtn.innerHTML = `${icon('swap')}<span>${esc(t('trade.with', { name: m?.name ?? '?' }))}</span>`;
}

function openSheet(id) {
  if (id === me()) {
    // my own card is the list under the board
    $('#players').parentElement.scrollTo({ top: 0, behavior: motion.reduced ? 'auto' : 'smooth' });
    return;
  }
  G.sheet = id;
  renderSheet(id);
  sh.openModal('player');
}

// ================================================================
// auctions
// ================================================================

function renderAuction(g) {
  const a = g.auction;
  if (!a) {
    if (sh.isOpen('auction')) sh.closeModal('auction');
    G.auctionSeen = null;
    return;
  }
  const meP = playerOf(me());
  const inIt = meP && !meP.bankrupt && !a.out.includes(me());
  // pops up once per auction for everyone still in it
  if (G.auctionSeen !== a.id) {
    G.auctionSeen = a.id;
    if (inIt && !document.hidden) sh.openModal('auction');
  }
  const high = a.bidder ? t('auction.high', { amount: money(a.high), name: sh.nameOf(a.bidder, false) }) : t('auction.noBids');
  const steps = [10, 50, 100].map(d => a.high + d).filter(v => meP && v <= meP.cash);
  const outList = a.out.map(id => esc(sh.nameOf(id, false))).join(', ');
  // bids keep coming in: don't lose an amount being typed
  const typing = document.activeElement?.id === 'bid-input';
  const typed = $('#bid-input')?.value || '';
  $('#auction-body').innerHTML = `
    <div class="auction-deed">${deedHtml(a.square, false)}</div>
    <p class="auction-high${a.bidder === me() ? ' mine' : ''}">${esc(high)}</p>
    <div id="auction-clock" class="clock" role="timer"><i></i></div>
    ${inIt ? `
      <p class="muted small">${esc(t('auction.yourCash', { amount: money(meP.cash) }))}</p>
      <div class="bids">${steps.map(v => `<button class="btn${v === steps[0] ? ' primary' : ''}" type="button" data-bid="${v}">${esc(t('bid.add', { amount: money(v) }))}</button>`).join('')}</div>
      <form id="bid-form" class="bid-form" novalidate><input id="bid-input" type="number" inputmode="numeric" min="${a.high + 1}" max="${meP.cash}" step="1" placeholder="${esc(t('auction.custom'))}" aria-label="${esc(t('auction.custom'))}" autocomplete="off"><button class="btn" type="submit">${esc(t('auction.bid'))}</button></form>
      <button class="btn ghost" type="button" data-act="passAuction"${a.bidder === me() ? ' disabled' : ''}>${esc(t('auction.pass'))}</button>`
    : `<p class="auction-note">${esc(t(meP && !meP.bankrupt ? 'auction.youreOut' : 'auction.watching'))}</p>`}
    ${outList ? `<p class="auction-note">${esc(t('auction.outList'))} ${outList}</p>` : ''}`;
  const input = $('#bid-input');
  if (input && typed) input.value = typed;
  if (input && typing) input.focus();
}

// ================================================================
// trades
// ================================================================

const tradable = i => !(SQ[i].type === 'street' && GROUP_SQ[SQ[i].group].some(j => game().houses[j] > 0));
const canTrade = () => {
  const g = game();
  return Boolean(g) && g.phase === 'play' && !g.auction && inGame() && g.players.some(p => p.id !== me() && !p.bankrupt);
};

function openTrade(to) {
  const g = game();
  if (!canTrade()) return;
  if (g.trade) { sh.toast(t('err.tradeBusy'), 'error'); return; }
  const others = g.players.filter(p => p.id !== me() && !p.bankrupt);
  if (!others.length) return;
  G.trade = { to: to || others[0].id, give: { cash: 0, props: [], cards: 0 }, take: { cash: 0, props: [], cards: 0 } };
  sh.closeModal('player');
  renderTradeComposer();
  sh.openModal('trade');
}

function sideHtml(side, owner, key) {
  const g = game();
  const p = playerOf(owner);
  const props = propsOf(g, owner);
  return `<div class="trade-side" data-side="${key}">
    <h3>${avatarHtml(sh.member(owner), 'sm')}${esc(t(key === 'give' ? 'trade.youGive' : 'trade.theyGive', { name: sh.nameOf(owner) }))}</h3>
    <div class="tprops">${props.length ? props.map(i => {
      const ok = tradable(i);
      return `<label class="tprop g-${groupOf(i)}"${ok ? '' : ` title="${esc(t('err.sellBuildingsFirst'))}"`}>
        <input type="checkbox" data-prop="${i}"${side.props.includes(i) ? ' checked' : ''}${ok ? '' : ' disabled'}>
        <i class="sw"></i><span class="tname">${esc(sqName(i))}${g.mortgaged[i] ? ` <em>${esc(t('deed.mortgagedShort'))}</em>` : ''}</span></label>`;
    }).join('') : `<p class="muted small">${esc(t('trade.noProps'))}</p>`}</div>
    <label class="tfield">${esc(t('trade.cash'))} <input type="number" inputmode="numeric" min="0" max="${p.cash}" step="1" value="${side.cash || ''}" placeholder="0" data-cash aria-label="${esc(t('trade.cash'))}"><small>/ ${money(p.cash)}</small></label>
    ${p.jailCards ? `<label class="tfield">${gi('ticket')}${esc(t('trade.cards'))} <input type="number" inputmode="numeric" min="0" max="${p.jailCards}" step="1" value="${side.cards || ''}" placeholder="0" data-cards aria-label="${esc(t('trade.cards'))}"><small>/ ${p.jailCards}</small></label>` : ''}
  </div>`;
}

function renderTradeComposer() {
  const g = game();
  const tr = G.trade;
  if (!g || !tr || g.phase !== 'play' || !playerOf(tr.to) || playerOf(tr.to).bankrupt) { sh.closeModal('trade'); return; }
  const others = g.players.filter(p => p.id !== me() && !p.bankrupt);
  setHtml($('#trade-partners'), others.map(p => `<button class="partner${p.id === tr.to ? ' on' : ''}" type="button" data-partner="${p.id}" aria-pressed="${p.id === tr.to}">${avatarHtml(sh.member(p.id))}${esc(sh.nameOf(p.id, false))}</button>`).join(''));
  // keep only what's still valid
  for (const [side, owner] of [[tr.give, me()], [tr.take, tr.to]]) side.props = side.props.filter(i => g.owner[i] === owner && tradable(i));
  // don't redraw under someone typing an amount
  if (!$('#trade-body').contains(document.activeElement) || !$('#trade-body').children.length) {
    $('#trade-body').innerHTML = sideHtml(tr.give, me(), 'give') + `<div class="swap-row" aria-hidden="true">${icon('swap')}</div>` + sideHtml(tr.take, tr.to, 'take');
  }
}

function readTradeForm() {
  const tr = G.trade;
  if (!tr) return;
  for (const key of ['give', 'take']) {
    const box = $(`#trade-body [data-side="${key}"]`);
    if (!box) continue;
    tr[key].props = $$('[data-prop]', box).filter(x => x.checked).map(x => Number(x.dataset.prop));
    tr[key].cash = Math.max(0, Math.floor(Number($('[data-cash]', box)?.value) || 0));
    tr[key].cards = Math.max(0, Math.floor(Number($('[data-cards]', box)?.value) || 0));
  }
}

async function sendTrade() {
  readTradeForm();
  const tr = G.trade;
  if (!tr) return;
  if (await sh.act('trade', { to: tr.to, give: tr.give, take: tr.take })) {
    sh.closeModal('trade');
    sh.toast(t('toast.offerSent', { name: sh.nameOf(tr.to, false) }), 'good');
  }
}

function listSide(side) {
  const bits = [];
  if (side.cash) bits.push(`<li>${gi('coins')}${money(side.cash)}</li>`);
  for (const i of side.props) bits.push(`<li><i class="sw g-${groupOf(i)}"></i>${esc(sqName(i))}${game().mortgaged[i] ? ` <em>${esc(t('deed.mortgagedShort'))}</em>` : ''}</li>`);
  if (side.cards) bits.push(`<li>${gi('ticket')}${esc(t('trade.cardsN', { n: side.cards }))}</li>`);
  return bits.length ? `<ul class="offer-list">${bits.join('')}</ul>` : `<p class="muted offer-none">${esc(t('trade.nothing'))}</p>`;
}

function renderOffer(g) {
  const tr = g.trade;
  if (!tr || tr.to !== me()) {
    if (sh.isOpen('offer')) sh.closeModal('offer');
    return;
  }
  const html = `<h2 class="offer-title">${avatarHtml(sh.member(tr.from))}<span><small class="caption">${esc(t('trade.title'))}</span>${esc(t('offer.title', { name: sh.nameOf(tr.from, false) }))}</span></h2>
    <div class="offer-cols"><div><h3>${esc(t('offer.youGet'))}</h3>${listSide(tr.give)}</div><div><h3>${esc(t('offer.youGive'))}</h3>${listSide(tr.take)}</div></div>`;
  if ($('#offer-body').dataset.html !== html) { $('#offer-body').dataset.html = html; $('#offer-body').innerHTML = html; }
  setHtml($('#offer-actions'), `<button class="btn primary" type="button" data-act="accept">${esc(t('offer.accept'))}</button><button class="btn" type="button" data-act="reject">${esc(t('offer.decline'))}</button>`);
  if (G.offerSeen !== tr.id) {
    G.offerSeen = tr.id;
    if (!document.hidden) sh.openModal('offer');
  }
}

// ================================================================
// the end
// ================================================================

function maybeShowResults(g, boot) {
  if (g.phase === 'play') {
    if (G.resultsKey) { sh.closeModal('results'); G.resultsKey = null; }
    return;
  }
  const key = g.id;
  if (G.resultsKey === key) return;
  G.resultsKey = key;
  const gen = G.gen;
  // after the last move and the word on the board; if something dropped the queue meanwhile
  // (the tab was hidden), the sheet still comes, just without the celebration
  const show = () => { if (G.resultsKey === key) showResults(!document.hidden && gen === G.gen); };
  if (boot) setTimeout(show, 80);
  else G.chain.then(() => sleep(900)).then(show);
}

function showResults(celebrate) {
  const g = game();
  if (!g?.standings) return;
  const win = g.winner === me();
  $('#results-body').innerHTML = `
    <p class="results-title">${icon('trophy')}${esc(t(win ? 'results.youWin' : 'results.wins', { name: sh.nameOf(g.winner, false) }))}</p>
    <p class="results-sub">${esc(t(g.endReason === 'time' ? 'results.byTime' : 'results.byBankrupt'))}</p>
    <table class="results-table"><thead><tr><th></th><th></th><th>${esc(t('results.worth'))}</th></tr></thead><tbody>${g.standings.map(s => `
      <tr class="${s.id === g.winner ? 'winner' : ''}${s.id === me() ? ' me' : ''}">
        <td class="num">${s.place}</td>
        <td><span class="who">${avatarHtml(sh.member(s.id), 'sm')}<span>${esc(sh.nameOf(s.id))}</span>${s.bankrupt ? `<span class="tag off">${esc(t('tag.bankrupt'))}</span>` : ''}</span></td>
        <td class="num">${s.bankrupt ? '—' : money(s.worth)}</td>
      </tr>`).join('')}</tbody></table>`;
  $('#results-actions').innerHTML = sh.isHost()
    ? `<button class="btn primary" type="button" data-host="start">${esc(t('results.again'))}</button><button class="btn" type="button" data-host="lobby">${esc(t('results.lobby'))}</button>`
    : `<p class="muted results-note">${esc(t('results.waitHost', { name: sh.hostName() }))}</p><button class="btn ghost" type="button" data-close>${esc(t('modal.close'))}</button>`;
  sh.openModal('results');
  if (celebrate && win) vibrate([80, 60, 80]);
}

// ================================================================
// first game, language, keyboard
// ================================================================

function showIntro() {
  const m = sh.member(me());
  $('#intro-you').innerHTML = m
    ? `<span class="intro-token" style="--av:${colorOf(me())}">${esc([...m.name][0].toUpperCase())}</span><span>${esc(t('intro.you'))}</span>`
    : '';
  sh.openModal('intro');
}

// Everything drawn from words is drawn again, quietly (no replayed sounds or animations).
function relabel() {
  G.boardSig = '';
  for (const el of $$('#board .tile .nm')) {
    const sq = SQ[Number(el.closest('.tile').dataset.sq)];
    el.textContent = sqShort(sq.i);
  }
  G.story = [];
  $('#story').innerHTML = '';
  for (const ev of G.logEvents) logEvent(ev, false);
  if (game()) redraw();
  if (G.deed !== null && sh.isOpen('deed')) renderDeed(G.deed);
  if (G.sheet && sh.isOpen('player')) renderSheet(G.sheet);
  if (sh.isOpen('trade')) renderTradeComposer();
  if (sh.isOpen('results')) showResults(false);
}

function onKey(e) {
  const g = game();
  if (!g || document.body.dataset.screen !== 'game' || sh.modalOpen()) return;
  const k = e.key.toLowerCase();
  if (k === 'r' || k === ' ') {
    if (g.canRoll) { e.preventDefault(); send('roll'); }
  } else if (k === 'b' && g.canBuy) send('buy');
  else if (k === 'a' && g.canDecline) send('decline');
  else if (k === 'e' && g.canEnd) send('endTurn');
}

// ================================================================
// wiring
// ================================================================

// A double tap is one action: the same thing isn't sent twice within half a second.
function send(action, extra) {
  if (Date.now() - (G.sent[action] || 0) < 500) return Promise.resolve(false);
  G.sent[action] = Date.now();
  return sh.act(action, extra);
}

async function onAct(btn) {
  const g = game();
  switch (btn.dataset.act) {
    case 'roll': if (!G.rolling) send('roll'); break;
    case 'buy': send('buy'); break;
    case 'decline': send('decline'); break;
    case 'endTurn': send('endTurn'); break;
    case 'payJail': send('payJail'); break;
    case 'jailCard': send('jailCard'); break;
    case 'payDebt': send('payDebt'); break;
    case 'bankrupt': if (sh.confirmTap(btn, t('confirm.bankrupt'))) send('bankrupt'); break;
    case 'openAuction': sh.openModal('auction'); break;
    case 'passAuction': send('passAuction'); break;
    case 'deed': if (g?.offer != null) openDeed(g.offer); break;
    case 'results': showResults(false); break;
    case 'tradeCancel': send('tradeCancel'); break;
    case 'openOffer': sh.openModal('offer'); break;
    case 'accept': if (await send('tradeAnswer', { accept: true })) sh.closeModal('offer'); break;
    case 'reject': if (await send('tradeAnswer', { accept: false })) sh.closeModal('offer'); break;
    default: break;
  }
}

const anchorFor = id => $(`#players [data-pid="${id}"]`) || null;

function wire() {
  for (const el of $$('[data-icon]')) el.insertAdjacentHTML('afterbegin', markOf(el.dataset.icon));
  buildBoard();
  setFaces(null);
  const trade = $('#btn-trade');
  trade.innerHTML = `${icon('swap')}<span>${esc(t('btn.trade'))}</span>`;
  trade.addEventListener('click', () => openTrade());

  document.addEventListener('click', e => {
    const act = e.target.closest('[data-act]');
    if (act && !act.disabled) return onAct(act);
    const tile = e.target.closest('#board .tile');
    if (tile) return openDeed(Number(tile.dataset.sq));
    const deed = e.target.closest('[data-deed]');
    if (deed) { sh.closeModal('player'); return openDeed(Number(deed.dataset.deed)); }
    const pl = e.target.closest('#players [data-pid]');
    if (pl) return openSheet(pl.dataset.pid);
    const manage = e.target.closest('[data-manage]');
    if (manage && !manage.disabled) return send(manage.dataset.manage, { square: Number(manage.dataset.sq) });
    const bid = e.target.closest('[data-bid]');
    if (bid) return sh.act('bid', { amount: Number(bid.dataset.bid) });
    const partner = e.target.closest('[data-partner]');
    if (partner && G.trade) {
      readTradeForm();
      G.trade = { to: partner.dataset.partner, give: G.trade.give, take: { cash: 0, props: [], cards: 0 } };
      $('#trade-body').innerHTML = '';
      renderTradeComposer();
    }
  });
  document.addEventListener('submit', e => {
    if (e.target.id !== 'bid-form') return;
    e.preventDefault();
    const v = Math.floor(Number($('#bid-input').value));
    if (v > 0) sh.act('bid', { amount: v });
  });
  $('#trade-body').addEventListener('change', readTradeForm);
  $('#btn-trade-send').addEventListener('click', sendTrade);
  $('#btn-trade-with').addEventListener('click', () => openTrade(G.sheet));
  $('#card-pop').addEventListener('click', hideCard);
  new ResizeObserver(layoutBoard).observe($('.stage'));
  window.addEventListener('resize', layoutBoard);
}

// ================================================================
// go
// ================================================================

sh = createShell({
  game: 'monopoly',
  title: 'title.page',
  settings: SETTINGS_UI,
  hasEffects: true,
  lobbyExtra: s => `<span class="lobby-tip">${gi('coins')}<span>${esc(t('lobby.tip', { amount: money(s.settings?.startCash ?? 1500) }))}</span></span>`,
  // the server sends bare numbers; a player reads money
  errorParams: p => ({ ...p, amount: p?.amount != null ? money(p.amount) : undefined, min: p?.min != null ? money(p.min) : undefined }),
  onState: renderState,
  onScreen: () => { layoutBoard(); $('.mono').scrollTop = 0; },   // (back to the board, not where the players were left)
  onRelabel: relabel,
  onModalClose: name => {
    if (name === 'deed') G.deed = null;
    if (name === 'player') G.sheet = null;
    if (name === 'trade') G.trade = null;
  },
  onKey,
  anchorFor,
});
wire();
