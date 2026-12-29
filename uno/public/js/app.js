// UNO Night: the table. Everything around it (the home and lobby screens, the chat, the menu,
// who may join, the connection) is the shared shell's; this file draws the board and turns
// what the server says into cards, seats and play.

import { createCard, createBack, cardName, sortHand, tiltFor, setSide, setBlankRule, blankGlyph, COLOR_HEX } from './cards.js';
import { sfx } from '/shared/sound.js';
import { bubble, vibrate } from '/shared/fx.js';
import * as vfx from '/shared/vfx.js';
import { icon, svgIcon } from '/shared/icons.js';
import { $, $$, esc, avatarHtml, cap, store, confirmTap } from '/shared/util.js';
import { t } from './i18n.js';
import { createShell } from '/shared/shell.js';

// ================================================================
// settings, icons, state
// ================================================================

const cardsOpt = n => [n, () => t('opt.cards', { n })];
// the order of the server's BLANK_RULES: the setting is an index into it
const BLANK_RULES = ['choice', 'draw20', 'allDraw4', 'swapWith', 'rotateHands', 'shuffleHands', 'again'];
const SETTINGS_UI = [
  { key: 'flip', hint: true, type: 'bool' },
  { key: 'startCards', type: 'select', options: [cardsOpt(5), cardsOpt(7), cardsOpt(10), cardsOpt(15)] },
  { key: 'targetScore', hint: true, type: 'select', options: [[0, () => t('opt.oneRound')], ...[100, 250, 500, 1000].map(n => [n, () => t('opt.points', { n })])] },
  { key: 'turnTimer', hint: true, type: 'select', options: [[0, () => t('opt.off')], ...[15, 30, 60].map(n => [n, () => t('opt.seconds', { n })])] },
  { key: 'unoPenalty', type: 'select', options: [cardsOpt(2), cardsOpt(4)] },
  { key: 'unoLastCard', hint: true, type: 'bool' },
  { key: 'multiPlay', hint: true, type: 'bool' },
  { key: 'lastStanding', hint: true, type: 'bool' },
  { key: 'bonuses', hint: true, type: 'bool' },
  { key: 'stacking', hint: true, type: 'bool' },
  { key: 'challenge', hint: true, type: 'bool' },
  { key: 'challengeColor', hint: true, type: 'bool' },
  { key: 'drawUntilPlayable', hint: true, type: 'bool' },
  { key: 'forcePlay', hint: true, type: 'bool' },
  { key: 'jumpIn', hint: true, type: 'bool' },
  { key: 'blank', hint: true, type: 'bool' },
  { key: 'blankRule', hint: true, type: 'select', options: BLANK_RULES.map((r, i) => [i, () => t(`blank.${r}`)]) },
];
const SORT_MODES = ['color', 'value', 'none'];
const BONUS_ICON = { catch: 'warning', combo: 'sparkles', finish: 'trophy', streak: 'bolt' };

// Icons only UNO needs; the rest come from the shared set.
const OWN_ICONS = {
  bolt: svgIcon('<path d="M13 3.5L5.5 13.5H11l-1 7 7.5-10H12z"/>'),
  eye: svgIcon('<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>'),
  cw: svgIcon('<path d="M20 12a8 8 0 1 1-2.7-6M20 3.5V8h-4.5"/>'),
  ccw: svgIcon('<path d="M4 12a8 8 0 1 0 2.7-6M4 3.5V8h4.5"/>'),
};
const ic = name => OWN_ICONS[name] ?? icon(name);

const savedSort = store.get('uno.sort');
const G = {
  room: null,          // the seat the table was drawn for
  gameId: null,
  lastSeq: 0,
  logEvents: [],       // kept so the log can be redrawn when the language changes
  sig: {},             // what each keyed renderer drew last
  sortMode: SORT_MODES.includes(savedSort) ? savedSort : 'color',
  drawAsk: 0,          // a timer: the Draw button is waiting for a second tap
  peek: false,         // UNO Flip: showing the other side of my own cards
  wasMyTurn: false,
  prevMyTurn: false,
  timerRaf: 0,
  lastTickSec: -1,
  busy: false,
  resultsKey: null,
  resultsTimer: 0,
  resultsView: 'results',
  sel: null,           // multi-card selection: { value, ids }
  unoArmed: false,     // UNO pressed before playing: the next play carries the call
  unoLate: false,      // UNO pressed while a play was in flight: call it right after
  drop: null,          // cards dropped on the pile, waiting for the server: { ghost, rects }
  justDragged: false,
  pickResolve: null,
  seats: new Map(),     // id → token, wherever it sits
};

let sh;   // the shared shell, once createShell() has run
const me = () => sh.me();
const colorName = c => t(`color.${c}`);
const touchScreen = matchMedia('(pointer: coarse)');
const portrait = matchMedia('(orientation: portrait) and (max-width: 640px)');

// ================================================================
// small helpers
// ================================================================

// A button's words and icon, redrawn only when they change (a confirm prompt survives a re-render).
function setLabel(btn, text, mark = '') {
  const html = `${mark ? ic(mark) : ''}<span>${esc(text)}</span>`;
  if (btn.dataset.label === html) return;
  btn.dataset.label = html;
  btn.innerHTML = html;
}

// Where a player sits: everyone, you included, has a token on the mat.
function seatEl(id) {
  return $(`#seats > .seat[data-id="${id}"]`);
}
const anchorFor = id => seatEl(id)?.querySelector('.avatar') || null;

function seatOrder(g) {
  const idx = g.players.findIndex(p => p.id === me());
  if (idx < 0) return g.players;
  return [...g.players.slice(idx + 1), ...g.players.slice(0, idx)];
}

// Who plays when: the current player first, then everyone still holding cards in the
// direction of play.
function turnOrder(g) {
  const n = g.players.length;
  const start = g.players.findIndex(p => p.id === g.current);
  if (start < 0) return [];
  const order = [];
  for (let k = 0; k < n; k++) {
    const p = g.players[(((start + k * g.direction) % n) + n) % n];
    if (!p.place) order.push(p);
  }
  return order;
}

// Where each token goes, in pixels from the middle of the mat. On a tall mat the others sit
// on an ellipse (you at the bottom); on a wide one they sit in a row along the top edge, close
// together rather than flung to the corners. Either way they follow the order of play round
// from you, so the next player is the first one round to your left.
// On a mat too low for a row above the piles (a phone on its side), the row splits in two and
// sits level with the piles, left and right of them, still in the order of play.
function seatPlaces(box, k, short = false) {
  const css = getComputedStyle(document.documentElement);
  const px = name => parseFloat(css.getPropertyValue(name)) || 0;
  const w = box.clientWidth;
  const h = box.clientHeight;
  const sw = px('--seat-w');
  const mx = Math.max(px('--seat-mx'), sw / 2 + 8);
  const top = px('--seat-top');
  const step = k > 1 ? Math.min(sw + 56, (w - 2 * mx - sw) / (k - 1)) : 0;
  const rail = w >= h * 1.2 && (k < 2 || step >= sw + 4);
  const ry = Math.max(h / 2 - top - 34, 56);
  // the split row: half the seats on each side of the piles, packed toward them
  const half = ($('#mat .centre')?.offsetWidth || 120) / 2 + sw / 2 + 14;
  const nl = Math.ceil(k / 2), nr = k - nl;
  const side = (n, j) => Math.min(sw + 12, n > 1 ? (w / 2 - mx - half) / (n - 1) : 0) * j;
  const split = short && rail && w / 2 - mx - half >= (Math.max(nl, 1) - 1) * (sw + 4);
  return {
    rail,
    split,
    me: { x: 0, y: h / 2 - top },
    others: Array.from({ length: k }, (_, i) => {
      if (split) return i < nl ? { x: -half - side(nl, nl - 1 - i), y: 0 } : { x: half + side(nr, i - nl), y: 0 };
      if (rail) return { x: (i - (k - 1) / 2) * step, y: -(h / 2 - top) };
      const a = (seatAngles(k)[i] * Math.PI) / 180;
      return { x: Math.cos(a) * (w / 2 - mx), y: Math.sin(a) * ry };
    }),
  };
}

// You sit at the bottom (90°); the others follow the order of play round the mat, so the
// next player is the first one round to your left.
function seatAngles(k) {
  if (k === 1) return [270];
  const gap = Math.max(360 / (k + 1), 45);
  const step = (360 - 2 * gap) / (k - 1);
  return Array.from({ length: k }, (_, i) => 90 + gap + i * step);
}

const rectAround = (el, w) => {
  const r = el.getBoundingClientRect();
  const cx = r.left + r.width / 2;
  const cy = r.top + r.height / 2;
  return { left: cx - w / 2, top: cy - (w * 1.5) / 2, width: w, height: w * 1.5 };
};
const pileRect = () => $('#discard-pile').getBoundingClientRect();
const avatar = id => anchorFor(id);

// ================================================================
// state → table
// ================================================================

function forgetTable() {
  Object.assign(G, { gameId: null, lastSeq: 0, logEvents: [], sel: null, resultsKey: null, unoArmed: false, unoLate: false, prevMyTurn: false, peek: false, sig: {} });
}

function leaveTable() {
  clearTimeout(G.resultsTimer);
  closeBacks();
  endDrop();
  if (!G.gameId) return;
  sh.closeModal('results');
  stopTimer();
  forgetTable();
  document.body.dataset.color = 'none';
  document.body.dataset.side = '';
  updateRotateHint(false);
}

function renderState(s) {
  const game = s.game;
  // another room (or the same one joined again): nothing of the old table carries over
  if (sh.session !== G.room) {
    G.room = sh.session;
    forgetTable();
    sh.clearLog();
  }
  if (!game) return leaveTable();

  const boot = sh.app.booting;   // the first state after (re)connecting plays nothing
  if (G.gameId !== game.id) {
    G.gameId = game.id;
    G.lastSeq = 0;
    if (!boot) { G.logEvents = []; sh.clearLog(); }
  }
  renderGame(s, game, boot);
}

function renderGame(s, game, boot) {
  const handRects = new Map($$('#hand .card').map(el => [Number(el.dataset.id), el.getBoundingClientRect()]));
  const myP = game.players.find(p => p.id === s.me);
  const myTurn = game.phase === 'play' && game.current === s.me;

  // the mat's rim shows the color in play
  document.body.dataset.color = game.phase === 'play' ? game.color : 'none';
  document.body.dataset.side = game.settings.flip && game.phase === 'play' ? game.side : '';
  setSide(game.side);
  setBlankRule(BLANK_RULES[game.settings.blankRule]);
  const target = game.settings.targetScore;
  sh.setRound(target ? t('game.roundTarget', { n: game.round, target }) : t('game.roundSingle', { n: game.round }));

  $('#mat').classList.toggle('timer', Boolean(game.settings.turnTimer));
  renderSeats(s, game);
  renderNow(game);
  renderPiles(game, myTurn);
  const fresh = renderHand(game, myTurn);
  renderActions(game, myP, myTurn);
  renderStatus(game, myP, myTurn);
  startTimer();

  // A hidden tab doesn't run animation frames: flights would pile up (keeping the
  // played cards hidden on the pile) and all fire at once when you come back.
  const quiet = boot || document.hidden;
  if (!quiet && fresh.length) animateNewCards(fresh, handSource(game));
  processEvents(game, handRects, quiet);
  maybeShowResults(game, boot);

  if (myTurn && !G.prevMyTurn && !boot) {
    sfx.turn();
    vibrate(40);
  }
  G.prevMyTurn = myTurn;
  document.title = myTurn && document.hidden ? t('title.turn') : t('title.page');
}

// Seats are kept and patched in place (class, position, contents) instead of being
// rebuilt every turn, so the DOM churn stays tiny and the turn ring keeps its state.
function renderSeats(s, game) {
  const box = $('#seats');
  const inPlay = game.players.some(p => p.id === s.me);
  const others = seatOrder(game);
  const list = inPlay ? [game.players.find(p => p.id === s.me), ...others] : others;
  const next = game.phase === 'play' ? turnOrder(game)[1]?.id : null;
  const live = new Set();
  // a mat too low for a row of seats, the piles and you: your token moves into the dock
  const short = box.clientHeight < 250;
  const pos = seatPlaces(box, others.length, short);
  box.classList.toggle('rail', pos.rail);
  box.classList.toggle('split', pos.split);
  $('#mat').classList.toggle('short', short);
  $('#mat').classList.toggle('split', pos.split);

  for (const [i, p] of list.entries()) {
    const at = inPlay && i === 0 ? pos.me : pos.others[i - (inPlay ? 1 : 0)];
    const m = sh.member(p.id);
    const playing = game.phase === 'play' && p.id === game.current;
    const cls = ['seat'];
    if (playing) cls.push('turn');
    if (p.id === next) cls.push('next');
    if (p.vulnerable) cls.push('vulnerable');
    if (m && !m.connected) cls.push('offline');
    if (p.place) cls.push('done');
    if (p.id === s.me) cls.push('me');
    if (at.x < -1) cls.push('left');
    const style = `--ox:${at.x.toFixed(1)}px;--oy:${at.y.toFixed(1)}px`;

    const flag = p.place
      ? `<span class="flag place">${esc(t('seat.placeShort', { n: p.place }))}</span>`
      : playing ? `<span class="flag now">${esc(t('seat.now'))}</span>`
      : p.id === next ? `<span class="flag">${esc(t('seat.next'))}</span>` : '';
    // under the name: only what is out of the ordinary
    const meta = p.place
      ? (p.roundPoints || p.bonus ? `+${t('seat.score', { n: p.roundPoints + p.bonus })}` : '')
      : m && !m.connected ? t('tag.away') : '';
    const cards = esc(t('cards.count', { n: p.count }));
    const inner = `${flag}
      <span class="avatar-wrap"><span class="ring"></span>${avatarHtml(m)}${p.place ? '' : `<span class="count" role="img" aria-label="${cards}"><i></i>${p.count}</span>`}</span>
      <span class="sname"><span>${esc(m?.name ?? '?')}</span>${p.id === game.dealer && !p.place ? `<i class="dealer" title="${esc(t('seat.dealer'))}">D</i>` : ''}</span>
      ${meta ? `<span class="smeta">${esc(meta)}</span>` : ''}
      ${p.backs?.length ? `<button class="backs" type="button" data-backs="${p.id}" title="${esc(t('flip.backsTitle'))}" aria-label="${esc(t('flip.backsOf', { name: m?.name ?? '?' }))}">${backsHtml(p.backs)}</button>` : ''}
      ${p.uno ? '<span class="uno-tag">UNO</span>' : ''}
      ${p.vulnerable && inPlay && game.phase === 'play' ? `<button class="catch" type="button" data-catch="${p.id}">${esc(t('seat.catch'))}</button>` : ''}`;

    let el = G.seats.get(p.id);
    if (!el) {
      el = document.createElement('div');
      el.className = 'seat';
      el.dataset.id = p.id;
      el.setAttribute('role', 'group');
      G.seats.set(p.id, el);
    }
    const home = p.id === s.me && short ? $('#me-slot') : box;
    if (el.parentElement !== home) home.appendChild(el);
    const label = `${p.id === s.me ? `${t('you')}: ` : ''}${m?.name ?? '?'}${p.place ? `, ${t('seat.place', { n: p.place })}` : p.count ? `, ${t('cards.count', { n: p.count })}` : ''}${playing ? `, ${t('seat.now').toLowerCase()}` : ''}`;
    if (el.getAttribute('aria-label') !== label) el.setAttribute('aria-label', label);
    const className = cls.join(' ');
    if (el.className !== className) el.className = className;
    if (el.getAttribute('style') !== style) el.setAttribute('style', style);
    if (el._html !== inner) {
      el.innerHTML = inner;
      el._html = inner;
    }
    if (sh.voice.isSpeaking(p.id)) el.querySelector('.avatar')?.setAttribute('data-speaking', '');
    live.add(p.id);
  }
  for (const [id, el] of G.seats) if (!live.has(id)) { el.remove(); G.seats.delete(id); }

  // spectators, dealt in at the next game
  const waiting = s.members.filter(m => m.waiting);
  const chip = $('#waiting');
  chip.classList.toggle('hidden', !waiting.length);
  if (waiting.length) chip.innerHTML = `${icon('clock')}<span>${waiting.map(w => esc(w.name)).join(', ')}</span><small>${esc(t('seat.joinsNext'))}</small>`;
}

// UNO Flip: the other side of an opponent's cards faces the table, so everyone sees it.
const BACKS_SHOWN = 8;
function backsHtml(backs) {
  return `${backs.slice(0, BACKS_SHOWN).map(() => createBack().outerHTML).join('')}${backs.length > BACKS_SHOWN ? `<span class="more">+${backs.length - BACKS_SHOWN}</span>` : ''}`;
}

let backsPop = null;
function closeBacks() {
  backsPop?.el.remove();
  clearTimeout(backsPop?.timer);
  backsPop = null;
}

// Tap a player: the other side of their cards, big enough to read.
function toggleBacks(seat) {
  const id = seat.dataset.id;
  const open = backsPop?.id === id;
  closeBacks();
  const game = sh.state?.game;
  const p = game?.players.find(x => x.id === id);
  if (open || !p?.backs?.length) return;
  const dark = game.side !== 'dark';
  const el = document.createElement('div');
  el.className = 'backs-pop';
  el.innerHTML = `<b>${esc(t('flip.backsOf', { name: sh.member(id)?.name ?? '?' }))}</b><div class="cards">${
    p.backs.map(b => createCard({ id: 0, ...b }, b.value === 'wild' ? dark : undefined).outerHTML).join('')}</div>`;
  document.body.appendChild(el);
  // under the seat if it sits in the top half of the screen, otherwise above it
  const r = seat.getBoundingClientRect();
  const w = el.offsetWidth;
  const h = el.offsetHeight;
  const left = Math.min(Math.max(8, r.left + r.width / 2 - w / 2), innerWidth - w - 8);
  const top = r.top + r.height / 2 < innerHeight / 2 ? r.bottom + 8 : r.top - h - 8;
  el.style.left = `${left}px`;
  el.style.top = `${Math.max(8, top)}px`;
  backsPop = { id, el, timer: setTimeout(closeBacks, 6000) };
}

// What changes mid-game, in words, up in the top bar: the color, the direction, the side.
function renderNow(game) {
  const dir = t(game.direction > 0 ? 'dir.cw' : 'dir.ccw');
  const html = game.phase !== 'play' ? '' : [
    `<i title="${esc(colorName(game.color))}"></i>${esc(cap(colorName(game.color)))}`,
    `<span class="lg-dir" title="${esc(dir)}" role="img" aria-label="${esc(dir)}">${ic(game.direction > 0 ? 'cw' : 'ccw')}</span>`,
    game.settings.flip ? `<span class="side">${esc(t(`side.${game.side}`))}</span>` : '',
  ].join('');
  if (html === G.sig.now) return;
  G.sig.now = html;
  $('#g-now').innerHTML = html;
}

// What a pending draw costs: "+4", or "+?" for a Wild Draw Color.
const pendingLabel = p => (p.type === 'wildColor' ? '+?' : `+${p.count}`);

function renderPiles(game, myTurn) {
  const draw = $('#draw-pile');
  const can = myTurn && game.canDraw;
  const back = game.drawBack;
  const sigD = `${game.drawPile}|${pendingLabel(game.pending)}|${can}|${back ? `${back.color}:${back.value}` : ''}|${game.side}`;
  if (sigD !== G.sig.draw) {
    G.sig.draw = sigD;
    draw.innerHTML = '';
    const layers = Math.max(1, Math.min(3, game.drawPile));
    for (let i = 0; i < layers; i++) draw.appendChild(createBack());
    if (!game.drawPile) draw.lastChild.style.opacity = '0.25';
    // UNO Flip: the deck lies face down, so its top card shows its other side
    if (back) {
      const top = createCard({ id: 0, ...back }, back.value === 'wild' ? game.side !== 'dark' : undefined);
      top.classList.add('other-side');
      top.removeAttribute('role');
      draw.lastChild.replaceWith(top);
    }
    draw.insertAdjacentHTML('beforeend', `<span class="pile-count">${esc(t('pile.left', { n: game.drawPile }))}</span>`);
    if (game.pending.count > 0) draw.insertAdjacentHTML('beforeend', `<span class="pending-badge">${pendingLabel(game.pending)}</span>`);
    draw.classList.toggle('can', can);
    draw.disabled = !can;
  }

  const discard = $('#discard-pile');
  const sigX = `${game.recent.map(c => c.id).join(',')}|${game.color}|${game.side}`;
  if (sigX !== G.sig.discard) {
    G.sig.discard = sigX;
    discard.innerHTML = '';
    game.recent.forEach((c, i) => {
      const el = createCard(c);
      const isTop = i === game.recent.length - 1;
      el.style.rotate = `${tiltFor(c.id)}deg`;
      el.classList.toggle('under', !isTop);
      discard.appendChild(el);
    });
    discard.dataset.wild = game.top?.color === 'wild' ? game.color : '';
  }

  const ring = $('#direction');
  ring.classList.toggle('hidden', game.phase !== 'play');
  setRing(game.direction, game.pending.count > 0);
}

// A wild's face doesn't say its side: when peeking, the other side is the one not in play.
function cardFace(card, peek, side) {
  const el = peek && card.value === 'wild' ? createCard(card, side !== 'dark') : createCard(card);
  el.setAttribute('role', 'button');
  return el;
}

function renderHand(game, myTurn) {
  const hand = $('#hand');
  const wrap = $('#hand-wrap');
  const cards = game.hand ? sortHand(game.hand, G.sortMode) : [];
  const playable = new Set(game.playable);
  // UNO Flip: peek at the other side of your hand; it turns back when your turn comes
  const canPeek = Boolean(cards[0]?.back);
  if (myTurn && !G.wasMyTurn) G.peek = false;
  G.wasMyTurn = myTurn;
  const peek = G.peek = G.peek && canPeek;
  wrap.classList.toggle('hidden', !cards.length);
  setLabel($('#btn-peek'), t('flip.peek'), 'eye');
  $('#btn-peek').classList.toggle('hidden', !canPeek);
  $('#btn-peek').classList.toggle('on', peek);
  $('#btn-peek').title = t('flip.peekTitle');
  $('#btn-peek').setAttribute('aria-label', t('flip.peekTitle'));
  $('#btn-peek').setAttribute('aria-pressed', String(peek));
  setLabel($('#btn-sort'), t(`sort.${G.sortMode}`), 'sort');
  $('#btn-sort').title = t('sort.title', { mode: t(`sort.${G.sortMode}`) });
  $('#btn-sort').setAttribute('aria-label', $('#btn-sort').title);
  wrap.classList.toggle('peeking', peek);
  hand.classList.toggle('my-turn', myTurn && !peek);

  const existing = new Map($$('.card', hand).map(el => [Number(el.dataset.id), el]));
  const ordered = [];
  const fresh = [];
  for (const c of cards) {
    let el = existing.get(c.id);
    const shown = peek ? { id: c.id, ...c.back } : c;
    const faceKey = `${shown.color}:${shown.value}`;
    if (el) {
      existing.delete(c.id);
      if (el.dataset.face !== faceKey) {
        // turned over by a Flip (or a peek): same card, other face
        const turned = cardFace(shown, peek, game.side);
        turned.tabIndex = 0;
        el.replaceWith(turned);
        el = turned;
      }
    } else {
      el = cardFace(shown, peek, game.side);
      el.tabIndex = 0;
      fresh.push(el);
    }
    el.dataset.face = faceKey;
    el.classList.toggle('playable', !peek && myTurn && playable.has(c.id));
    el.classList.toggle('jump', !peek && !myTurn && playable.has(c.id));
    el.classList.toggle('drawn', game.drawn === c.id);
    el.classList.remove('hide-for-fly');
    if (!G.drop && !drag.active) el.classList.remove('drag-src');
    ordered.push(el);
  }
  for (const el of existing.values()) el.remove();
  ordered.forEach((el, i) => { if (hand.children[i] !== el) hand.insertBefore(el, hand.children[i] || null); });
  const sel = G.sel;
  if (sel && (!game.playable.includes(sel.ids[0]) || sel.ids.some(id => !game.hand.some(c => c.id === id)))) G.sel = null;
  renderSel();
  layoutHand();
  return fresh;
}

function togglePeek() {
  const game = sh.state?.game;
  if (!game?.hand?.[0]?.back) return;
  G.peek = !G.peek;
  if (G.peek) clearSel();
  sfx.card();
  renderHand(game, game.current === me() && game.phase === 'play');
  if (motionStill()) return;
  [...$$('#hand .card')].forEach((el, i) => {
    el.classList.remove('turning');
    el.style.setProperty('--flip-delay', `${Math.min(i, 12) * 20}ms`);
    void el.offsetWidth; // restart the 3D flip animation
    el.classList.add('turning');
  });
}
const motionStill = () => document.documentElement.classList.contains('calm');

// Cards shrink a little when the hand gets big, overlap to fit, and sit on a gentle arc.
function layoutHand() {
  const hand = $('#hand');
  const wrap = $('#hand-wrap');
  const n = hand.children.length;
  if (!n) return;
  const gapFor = (k, cw, avail) => (k > 1 ? Math.min(6, (avail - cw * k) / (k - 1)) : 6);

  // Narrow screens: a big hand in one row only shows card corners, so it goes on two
  // rows instead, the back row peeking out above the front one.
  hand.style.setProperty('--hs', '1');
  const full = hand.children[0].offsetWidth || 80;
  const rows = n >= 7 && wrap.clientWidth < 700 && gapFor(n, full, wrap.clientWidth - 16 - full * 0.4) < -full * 0.3;
  hand.classList.toggle('rows', rows);
  if (rows) {
    const per = Math.ceil(n / 2);
    const gap = Math.max(gapFor(per, full, wrap.clientWidth - 16), -full * 0.6);
    hand.style.setProperty('--gap', `${gap}px`);
    hand.style.setProperty('--per1', per - 1);
    for (const [i, el] of [...hand.children].entries()) {
      el.style.setProperty('--rot', '0deg');
      el.style.setProperty('--arc', '0px');
      el.style.removeProperty('--part');
      // a front row one card shorter sits centred under the back one: every card in it
      // moves half a card over (moving only the first would put it on top of the second)
      el.classList.toggle('lead', i >= per && n % 2 === 1);
    }
    return;
  }

  hand.style.setProperty('--hs', n > 9 ? Math.max(0.72, 9 / n).toFixed(3) : '1');
  const cw = hand.children[0].offsetWidth || 80;
  // leave room for the outer cards, which lean out of the row on the arc: a card turned by
  // `tilt` round a point 1.3 card-heights down leans out by sin(tilt) × 1.95 card widths
  const lean = Math.sin((Math.min(10, n * 1.1) * Math.PI) / 180) * 1.95 * cw;
  const avail = wrap.clientWidth - 16 - 2 * lean;
  const gap = Math.max(gapFor(n, cw, avail), -cw * 0.7);
  hand.style.setProperty('--gap', `${gap}px`);
  const mid = (n - 1) / 2;
  const tilt = Math.min(10, n * 1.1);
  const drop = Math.min(16, n * 1.6);
  [...hand.children].forEach((el, i) => {
    const k = mid ? (i - mid) / mid : 0;
    el.style.setProperty('--rot', `${(k * tilt).toFixed(2)}deg`);
    el.style.setProperty('--arc', `${((k * k - 1) * drop).toFixed(1)}px`); // middle cards ride highest
  });
}

// Where did my new cards come from? Usually the deck, but after a 7 swap or a 0
// rotation they are another player's old hand.
function handSource(g) {
  let src = null;
  for (const ev of g.events) {
    if (ev.seq <= G.lastSeq) continue;
    if (ev.type === 'swap' && (ev.player === me() || ev.target === me())) {
      src = ev.player === me() ? ev.target : ev.player;
    } else if (ev.type === 'rotate') {
      // hands move one seat along the direction of play
      const active = g.players.filter(p => !p.place).map(p => p.id);
      const i = active.indexOf(me());
      if (i >= 0) src = active[(i - ev.direction + active.length) % active.length];
    }
  }
  return (src && anchorFor(src)) || $('#draw-pile');
}

function animateNewCards(els, source) {
  const from = source.getBoundingClientRect();
  const big = els.length > 3;
  els.forEach((el, i) => {
    const r = el.getBoundingClientRect();
    // the animation replaces the card's own translate (its place on the arc), so it
    // has to start and end with that offset or the card snaps when it lands
    const arc = parseFloat(el.style.getPropertyValue('--arc')) || 0;
    const dx = from.left - r.left;
    const dy = from.top - r.top + arc;
    el.animate(
      [
        { translate: `${dx}px ${dy}px`, scale: `${from.width / el.offsetWidth}`, opacity: 0.35 },
        { translate: `0 ${arc - 6}px`, scale: '1.04', opacity: 1, offset: 0.78 },
        { translate: `0 ${arc}px`, scale: '1', opacity: 1 },
      ],
      { duration: 420, delay: i * (big ? 50 : 95), easing: 'cubic-bezier(.22,.85,.25,1)', fill: 'backwards' },
    );
    sfx.deal(i);
  });
}

// What pressing UNO! does right now: 'play' = play the selected cards and call UNO with
// them, 'call' = plain call, 'arm' = remember it for the next play, null = nothing.
function unoMode(g, myP, myTurn) {
  if (!myP || g.phase !== 'play' || !g.hand) return null;
  const count = g.hand.length;
  if (G.sel && count - G.sel.ids.length === 1 && !g.safe) return 'play';
  if (g.canUno && (count === 1 || !g.settings.unoLastCard)) return 'call';
  // (playable is also set out of turn when a jump-in is possible)
  if (g.safe || count < 2 || !g.playable.length) return null;
  // could one play leave a single card? (same rule as the server's nearUno, minus unoLastCard)
  const groups = {};
  for (const c of g.hand) groups[c.value] = (groups[c.value] || 0) + 1;
  return count === 2 || (g.settings.multiPlay && Math.max(...Object.values(groups)) >= count - 1) ? 'arm' : null;
}

function pressUno() {
  const game = sh.state?.game;
  if (!game) return;
  const myP = game.players.find(p => p.id === me());
  const mode = unoMode(game, myP, game.current === me());
  if (mode === 'play') playCards(G.sel.ids.slice(), { uno: true });
  else if (mode === 'call') {
    // the call is its own request: if the card goes down right after, the play can reach the
    // server first and leave us catchable, so the next play carries the call as well
    G.unoArmed = true;
    sh.act('uno');
  } else if (mode === 'arm') {
    // a second press must not quietly take the call back: armed stays armed
    if (!G.unoArmed) sfx.pick();
    G.unoArmed = true;
    renderActions(game, myP, game.current === me());
  }
  // pressed while a play is still on its way: send the call once the play has landed
  if (G.busy) G.unoLate = true;
}

function renderActions(g, myP, myTurn) {
  const uno = $('#btn-uno');
  const count = myP?.count ?? 0;
  const mode = unoMode(g, myP, myTurn);
  // selecting the cards to play ('play') must not drop an earlier press
  if (!mode) G.unoArmed = false;
  const safe = g.safe && !myP?.vulnerable;
  uno.classList.toggle('hidden', !mode && !(safe && g.canUno));
  uno.classList.toggle('done', safe);
  uno.classList.toggle('armed', G.unoArmed);
  setLabel(uno, safe ? t('btn.unoDone') : G.unoArmed ? t('btn.unoArmed') : t('btn.uno'), safe ? 'check' : '');
  uno.disabled = safe;
  uno.classList.toggle('hot', !G.unoArmed && (Boolean(myP?.vulnerable) || (mode && mode !== 'call') || (count >= 2 && myTurn && !g.safe && g.playable.length > 0)));

  // between rounds the host deals the next one from here, so the results dialog can be closed
  const next = $('#btn-next');
  next.classList.toggle('hidden', g.phase === 'play' || !sh.isHost());
  if (g.phase !== 'play') setLabel(next, t(g.phase === 'gameOver' ? 'res.again' : 'res.next'), 'play');

  const draw = $('#btn-draw');
  draw.classList.toggle('hidden', !g.canDraw);
  // when nothing can be played, drawing is the one thing to do
  const only = g.canDraw && myTurn && !g.playable.length && !g.pending.count;
  draw.classList.toggle('primary', only);
  draw.classList.toggle('beckon', only);
  // (while the button asks "draw anyway?", its question stays up)
  if (!g.canDraw || !G.drawAsk) {
    if (g.pending.type === 'wildColor') setLabel(draw, t('btn.takeUntil', { color: colorName(g.pending.color) }));
    else if (g.pending.count > 0) setLabel(draw, t(g.canChallenge ? 'btn.accept' : 'btn.take', { n: g.pending.count }));
    else setLabel(draw, t('btn.draw'));
  }
  $('#btn-pass').classList.toggle('hidden', !g.canPass);
  $('#btn-challenge').classList.toggle('hidden', !g.canChallenge);
  $('#btn-challenge').classList.toggle('primary', g.canChallenge);
}

function renderStatus(g, myP, myTurn) {
  const el = $('#status');
  let text;
  let cls = '';
  const cur = sh.member(g.current);
  const curName = cur?.name ?? '?';
  if (g.phase !== 'play') {
    text = sh.isHost()
      ? t(g.phase === 'gameOver' ? 'status.gameOverHost' : 'status.roundOverHost')
      : t(g.phase === 'gameOver' ? 'res.waitNew' : 'res.waitNext', { name: sh.hostName() });
  } else if (!myP) text = t('status.spectating', { name: curName });
  else if (myP.place) text = t('status.finished', { place: myP.place, name: curName });
  else if (G.sel) {
    cls = 'mine';
    const v = G.sel.value;
    text = t('multi.hint', { v: isNaN(Number(v)) ? t(`value.${v}`) : v });
  } else if (myTurn) {
    cls = 'mine';
    if (g.canChallenge) { text = t('status.challenge', { card: cardName(g.top) }); cls = 'danger'; }
    else if (g.pending.type === 'wildColor') { text = t('reason.takeUntil', { color: colorName(g.pending.color) }); cls = 'danger'; }
    else if (g.pending.count > 0) { text = t('status.stack', { n: g.pending.count }); cls = 'danger'; }
    else if (g.drawn !== null) text = t(g.canPass ? 'status.drawnPass' : 'status.drawnForced');
    else {
      const next = turnOrder(g)[1];
      text = t(g.playable.length ? 'status.yourTurn' : 'status.noMatch') + (next ? t('status.thenNext', { name: sh.member(next.id)?.name ?? '?' }) : '');
    }
  } else {
    const wait = turnOrder(g).findIndex(p => p.id === me());
    text = t('status.theirTurn', { name: curName }) + (cur && !cur.connected ? t('status.away') : '');
    if (wait === 1) { text += t('status.youNext'); cls = 'soon'; }
    else if (wait > 1) text += t('status.youIn', { n: wait });
  }
  el.className = `status ${cls}`;
  el.textContent = text;
}

// ---------------- turn timer ----------------
// The ring around the active player's avatar runs down with the turn timer.

function startTimer() {
  cancelAnimationFrame(G.timerRaf);
  const g = sh.state?.game;
  if (!g || g.phase !== 'play' || !g.settings.turnTimer) return;
  const total = g.settings.turnTimer * 1000;
  const tick = () => {
    const gg = sh.state?.game;
    if (!gg || gg !== g) return;
    const left = g.turnStartedAt + total - (Date.now() + sh.skew);
    const ring = seatEl(g.current)?.querySelector('.ring');
    if (ring) {
      ring.style.setProperty('--t', Math.max(0, Math.min(1, left / total)).toFixed(4));
      ring.classList.toggle('low', left < 5000);
    }
    const sec = Math.ceil(left / 1000);
    if (g.current === me() && sec <= 5 && sec > 0 && sec !== G.lastTickSec) { G.lastTickSec = sec; sfx.tick(); }
    if (left > 0) G.timerRaf = requestAnimationFrame(tick);
  };
  tick();
}
function stopTimer() { cancelAnimationFrame(G.timerRaf); }

// ---------------- direction ring ----------------
// Static otherwise: it only turns over when the direction of play changes.

function setRing(dir, racing) {
  const ring = $('#direction');
  ring.classList.toggle('racing', racing);
  // the arrowheads are drawn clockwise: mirror them when play runs the other way
  const arrows = $('#dir-arrows');
  const flipped = dir < 0 ? 'matrix(-1 0 0 1 200 0)' : '';
  if ((arrows.getAttribute('transform') || '') !== flipped) arrows.setAttribute('transform', flipped);
}

// ================================================================
// events → animations, sounds, log
// ================================================================

function processEvents(g, handRects, boot) {
  const fresh = g.events.filter(e => e.seq > G.lastSeq);
  if (g.events.length) G.lastSeq = Math.max(G.lastSeq, g.events[g.events.length - 1].seq);
  const ctx = { drawIdx: 0, playIdx: 0 };
  for (const ev of fresh) {
    logEvent(ev);
    if (boot) continue;
    try { animateEvent(ev, g, handRects, ctx); } catch (err) { console.warn(err); }
    if (ev.type === 'draw') ctx.drawIdx += Math.min(ev.count, 4);
    if (ev.type === 'play') ctx.playIdx++;
  }
}

const centerOf = el => {
  const r = el?.getBoundingClientRect();
  return r && r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2, r } : null;
};

// Deal: backs fly round-robin from the deck to every opponent.
function dealToSeats(g) {
  const from = $('#draw-pile').getBoundingClientRect();
  const seats = seatOrder(g).filter(p => p.id !== me() && !p.place);
  const per = Math.min(7, ...seats.map(p => p.count));
  seats.forEach((p, si) => {
    const seat = seatEl(p.id);
    if (!seat) return;
    const to = rectAround(seat.querySelector('.avatar-wrap') || seat, 26);
    for (let k = 0; k < per; k++) {
      const delay = (k * seats.length + si) * 38;
      const back = createBack();
      back.classList.add('lite');
      vfx.flyArc(back, from, to, { duration: 380, delay, rotFrom: 0, rotTo: 200 + Math.random() * 160, lift: 0.18 });
      setTimeout(() => sfx.deal(0), delay + 300);
    }
  });
}

// how hard a card hits the pile
const HEAVY = { wild4: 2.2, wildColor: 2.2, draw5: 2, draw2: 1.5, wild2: 1.5, draw1: 1.2 };

function animateEvent(ev, g, handRects, ctx) {
  const mine = ev.player === me();
  switch (ev.type) {
    case 'play': {
      const pile = $('#discard-pile');
      const toRect = pile.getBoundingClientRect();
      const dropped = G.drop?.rects.get(ev.card.id);
      let fromRect = dropped || (mine ? handRects.get(ev.card.id) : null);
      if (!fromRect) {
        const seat = seatEl(ev.player);
        fromRect = seat ? rectAround(seat.querySelector('.avatar-wrap') || seat, 40) : null;
      }
      if (dropped) G.drop.ghost.querySelector(`[data-id="${ev.card.id}"]`)?.remove();
      // the card is already drawn on the pile: hide it until the flying copy lands
      const onPile = pile.querySelector(`.card[data-id="${ev.card.id}"]`);
      const heavy = HEAVY[ev.card.value] || (ev.card.color === 'wild' ? 1.4 : 1);
      const delay = ctx.playIdx * 150;
      const duration = dropped ? 260 : mine ? 440 : 560;
      if (onPile) {
        onPile.style.visibility = 'hidden';
        // never leave the real top card hidden (and the previous one showing) if the
        // flight gets dropped or stalls
        setTimeout(() => { onPile.style.visibility = ''; }, delay + duration + 600);
      }
      if (dropped) setTimeout(sfx.pick, delay);
      vfx.flyArc(createCard(ev.card), fromRect, toRect, {
        duration,
        delay,
        rotFrom: mine ? 0 : -50,
        rotTo: tiltFor(ev.card.id),
        lift: dropped ? 0.05 : mine ? 0.18 : 0.24,
        flip: !mine,
        onLand: () => {
          if (onPile) {
            onPile.style.visibility = '';
            if (!motionStill()) {
              onPile.classList.remove('landed');
              void onPile.offsetWidth;
              onPile.classList.add('landed');
              pile.classList.remove('impact');
              void pile.offsetWidth;
              pile.classList.add('impact');
              setTimeout(() => {
                onPile.classList.remove('landed');
                pile.classList.remove('impact');
              }, 380);
            }
          }
          sfx.slam(heavy);
          if (ev.card.color === 'wild') sfx.wild();
        },
      });
      if (G.drop && !G.drop.ghost.children.length) endDrop();
      break;
    }
    case 'draw': {
      const penalty = ev.reason !== 'draw';
      for (let i = 0; i < Math.min(ev.count, 4); i++) sfx.draw(ctx.drawIdx + i);
      const hit = penalty && ev.count >= 2;
      if (hit) {
        // land after the card that caused it
        setTimeout(() => {
          sfx.penalty();
          vfx.stamp(avatar(ev.player), `+${ev.count}`, '#e5322d');
          if (mine) vibrate([80, 40, 80]);
        }, ctx.playIdx ? 480 : 120);
      }
      if (!mine) {
        const seat = seatEl(ev.player);
        if (!seat) break;
        const from = $('#draw-pile').getBoundingClientRect();
        const to = rectAround(seat.querySelector('.avatar-wrap') || seat, 28);
        for (let i = 0; i < Math.min(ev.count, 6); i++) {
          vfx.flyArc(createBack(), from, to, { duration: 420, delay: (hit && ctx.playIdx ? 380 : 0) + (ctx.drawIdx + i) * 70, rotTo: 20 + i * 8, lift: 0.15 });
        }
      }
      break;
    }
    case 'skip':
      setTimeout(() => {
        sfx.skip();
        vfx.stamp(avatar(ev.player), '⊘', '#f5b800');
      }, ctx.playIdx ? 450 : 150);
      break;
    case 'reverse':
      sfx.reverse();
      if (!motionStill()) {
        const dir = $('#direction');
        dir.classList.remove('flip');
        void dir.offsetWidth;
        dir.classList.add('flip');
      }
      break;
    case 'uno':
      sfx.uno();
      bubble(avatar(ev.player), t('btn.uno'), 'uno');
      vibrate(60);
      break;
    case 'caught': {
      sfx.caught();
      bubble(avatar(ev.player), t('ev.caught'), 'bad');
      const n = g.settings.unoPenalty;
      if (mine) sh.toast(t('toast.caughtMe', { by: sh.nameOf(ev.by), n }), 'error');
      else if (ev.by === me()) sh.toast(t('toast.youCaught', { who: sh.nameOf(ev.player), n }), 'good');
      else sh.toast(t('toast.caught', { by: sh.nameOf(ev.by), who: sh.nameOf(ev.player), n }));
      break;
    }
    case 'challenge':
      sh.toast(t(ev.success ? 'toast.challengeOk' : 'toast.challengeBad', { a: sh.nameOf(ev.player), b: sh.nameOf(ev.target) }), ev.success ? 'good' : 'error', 3200);
      break;
    case 'swap': {
      sfx.swap();
      const key = mine ? 'toast.swapMe' : ev.target === me() ? 'toast.swapHitMe' : 'toast.swap';
      sh.toast(t(key, { a: sh.nameOf(ev.player), b: sh.nameOf(ev.target) }), 'info', 3000);
      if (centerOf(avatar(ev.player)) && centerOf(avatar(ev.target))) {
        vfx.flyArc(createBack(), rectAround(avatar(ev.player), 30), rectAround(avatar(ev.target), 30), { duration: 600, lift: 0.2 });
        vfx.flyArc(createBack(), rectAround(avatar(ev.target), 30), rectAround(avatar(ev.player), 30), { duration: 600, lift: -0.2 });
      }
      break;
    }
    case 'flip':
      // after the card that caused it lands
      setTimeout(() => {
        sfx.swap();
        if (!motionStill()) {
          document.body.classList.remove('flipping');
          void document.body.offsetWidth;
          document.body.classList.add('flipping');
          setTimeout(() => document.body.classList.remove('flipping'), 650);
        }
        sh.toast(t('ev.flip'), 'info', 1800);
        vibrate([40, 30, 40]);
      }, ctx.playIdx ? 420 : 0);
      break;
    case 'bonus':
      // after the play or catch that earned it has landed
      setTimeout(() => {
        sfx.shimmer();
        vfx.stamp(avatar(ev.player), `+${ev.points}`, '#3ddc84');
        if (mine) sh.toast(t('toast.bonus', { label: t(`bonus.${ev.kind}`), pts: ev.points }), 'good', 2200);
      }, ctx.playIdx ? 600 : 250);
      break;
    case 'rotate':
      sfx.swap();
      sh.toast(t('toast.rotate'), 'info', 3000);
      break;
    case 'blank':
      // a swap or a turn of every hand says so itself, right after
      if (ev.effect === 'swapWith' || ev.effect === 'rotateHands') break;
      setTimeout(() => {
        sfx.shimmer();
        // said to me when I play it or am hit by it, about the others otherwise
        const key = mine ? 'toast.blankMe' : ev.target === me() ? 'toast.blankHitMe' : 'toast.blank';
        const text = t(ev.target ? `${key}.${ev.effect}` : mine ? key : 'toast.blank',
          { name: sh.nameOf(ev.player), target: sh.nameOf(ev.target), effect: t(`blank.${ev.effect}`) });
        sh.toast(text, ev.target === me() ? 'error' : 'info', 3200);
        vibrate([30, 20, 30]);
      }, ctx.playIdx ? 420 : 0);
      break;
    case 'shuffleHands':
      sfx.swap();
      break;
    case 'jumpIn':
      bubble(avatar(ev.player), t('ev.jumpIn'), 'good');
      break;
    case 'timeout':
      sh.toast(mine ? t('toast.timeoutMe') : t('toast.timeout', { name: sh.nameOf(ev.player) }), mine ? 'error' : 'info');
      break;
    case 'reshuffle':
      sh.toast(t('toast.reshuffle'), 'info', 1800);
      break;
    case 'roundStart':
      sh.toast(t('toast.roundStart', { n: ev.round }), 'good', 1800);
      requestAnimationFrame(() => dealToSeats(g));
      break;
    case 'finished': {
      setTimeout(mine ? sfx.win : sfx.uno, 300);
      sh.toast(mine ? t('toast.finishedMe', { place: ev.place, pts: ev.points }) : t('toast.finished', { name: sh.nameOf(ev.player), place: ev.place }), mine ? 'good' : 'info', 2500);
      bubble(avatar(ev.player), t('seat.placeShort', { n: ev.place }), 'good');
      if (mine) vfx.confetti(1500);
      break;
    }
    case 'roundOver': {
      if (ev.loser) {
        const lost = ev.loser === me();
        setTimeout(lost ? sfx.lose : sfx.win, 300);
        bubble(avatar(ev.loser), t('ev.lastOne'), 'bad');
      } else {
        const won = ev.winner === me();
        setTimeout(won ? sfx.win : sfx.lose, 300);
        bubble(avatar(ev.winner), won ? t('ev.iWin') : t('ev.out'), 'good');
      }
      if (ev.gameOver || ev.winner === me()) vfx.confetti(ev.gameOver ? 3000 : 1500);
      break;
    }
    case 'abandoned':
      sh.toast(t('toast.abandoned'), 'error', 3500);
      break;
    default:
      break;
  }
}

// Log lines are HTML, so names are escaped before they go into the template.
function describe(ev) {
  const actor = ev.player ?? ev.winner;
  const p = { who: esc(sh.nameOf(actor)), me: actor === me() };
  switch (ev.type) {
    case 'play':
      // a blank card says what it did right in its line
      return t('log.play', { ...p, card: esc(cardName(ev.card) + (ev.card.effect ? ` (${t(`blank.${ev.card.effect}`)})` : '')), color: ev.card.color === 'wild' ? colorName(ev.color) : '' });
    case 'draw':
      return t('log.draw', { ...p, n: ev.count, reason: ev.reason === 'draw' ? '' : t(`log.reason.${ev.reason}`) });
    case 'pass': return t('log.pass', p);
    case 'skip': return t('log.skip', p);
    case 'reverse': return t('log.reverse');
    case 'uno': return t('log.uno', p);
    case 'caught':
      return t('log.caught', { by: esc(sh.nameOf(ev.by)), who: esc(sh.nameOf(ev.player)), byMe: ev.by === me(), whoMe: ev.player === me() });
    case 'challenge':
      return t('log.challenge', { ...p, target: esc(sh.nameOf(ev.target)), ok: ev.success });
    case 'swap': return t('log.swap', { ...p, target: esc(sh.nameOf(ev.target)), targetMe: ev.target === me() });
    case 'rotate': return t('log.rotate');
    case 'blank': return ev.target ? t('log.blank', { ...p, target: esc(sh.nameOf(ev.target)), targetMe: ev.target === me() }) : null;
    case 'shuffleHands': return t('log.shuffleHands');
    case 'bonus': return t('log.bonus', { ...p, label: t(`bonus.${ev.kind}`), pts: ev.points });
    case 'flip': return t('log.flip', { dark: ev.side === 'dark', color: colorName(ev.color) });
    case 'jumpIn': return t('log.jumpIn', p);
    case 'timeout': return t('log.timeout', p);
    case 'reshuffle': return t('log.reshuffle');
    case 'roundStart':
      return t('log.roundStart', { n: ev.round, dealer: esc(sh.nameOf(ev.dealer, false)), card: esc(cardName(ev.card)) });
    case 'finished': return t('log.finished', { ...p, place: ev.place, pts: ev.points });
    case 'roundOver':
      if (ev.loser) return t('log.lastOne', { who: esc(sh.nameOf(ev.loser)), me: ev.loser === me(), over: ev.gameOver });
      return t('log.roundOver', { ...p, pts: ev.points, over: ev.gameOver });
    case 'abandoned': return t('log.abandoned');
    case 'leave': return t('log.leave');
    default: return null;
  }
}

function logEvent(ev, keep = true) {
  if (keep) {
    G.logEvents.push(ev);
    if (G.logEvents.length > 200) G.logEvents.shift();
  }
  const html = describe(ev);
  if (!html) return;
  const dot = ev.type === 'play' ? (ev.card.color === 'wild' ? COLOR_HEX[ev.color] : COLOR_HEX[ev.card.color]) : '';
  sh.logLine(html, { dot });
}

// ================================================================
// drag & drop onto the pile
// ================================================================

const drag = { pile: null, w: 0, h: 0, el: null, x0: 0, y0: 0, active: false, ids: null, ghost: null, over: false, offX: 0, offY: 0, tilt: 0, lastX: 0, lastT: 0 };

function dragGroup(el) {
  const g = sh.state?.game;
  if (!g || g.phase !== 'play' || !g.hand || G.busy) return null;
  const id = Number(el.dataset.id);
  const card = g.hand.find(c => c.id === id);
  if (!card) return null;
  const sel = G.sel;
  if (sel && card.value === sel.value) {
    if (!sel.ids.includes(id)) sel.ids.push(id);
    return sel.ids.slice();
  }
  if (g.playable.includes(id)) return [id];
  // a card that can't lead takes a playable twin along (multi-card play)
  const lead = g.settings.multiPlay && g.hand.find(c => c.value === card.value && g.playable.includes(c.id));
  return lead ? [lead.id, id] : null;
}

function startDrag(e) {
  const ids = dragGroup(drag.el);
  if (!ids) { drag.el = null; return; }
  if (G.sel) renderSel();
  drag.ids = ids;
  drag.active = true;
  // the card sits rotated on the arc: its bounding box is bigger than the card itself,
  // so take the real size and center the ghost where the card is
  const box = drag.el.getBoundingClientRect();
  const lead = { width: drag.el.offsetWidth, height: drag.el.offsetHeight };
  lead.left = box.left + (box.width - lead.width) / 2;
  lead.top = box.top + (box.height - lead.height) / 2;
  drag.offX = e.clientX - lead.left;
  drag.offY = e.clientY - lead.top;
  const ghost = document.createElement('div');
  ghost.className = 'drag-ghost';
  ghost.style.width = `${lead.width}px`;
  ghost.style.height = `${lead.height}px`;
  const hand = sh.state.game.hand;
  ids.forEach((id, i) => {
    const src = $(`#hand .card[data-id="${id}"]`);
    if (!src) return;
    const card = createCard(hand.find(c => c.id === id));
    card.style.setProperty('--cw', `${lead.width}px`);
    card.style.translate = `${i * 16}px ${-i * 4}px`;
    card.style.rotate = `${(i - (ids.length - 1) / 2) * 7}deg`;
    ghost.appendChild(card);
    src.classList.add('drag-src');
  });
  document.body.appendChild(ghost);
  drag.ghost = ghost;
  drag.lastX = e.clientX;
  drag.lastT = performance.now();
  drag.pile = pileRect(); // read once, not on every move
  drag.w = lead.width;
  drag.h = lead.height;
  $('#discard-pile').classList.add('drop-ready');
  document.body.classList.add('dragging');
  sfx.pick();
  moveDrag(e);
}

function moveDrag(e) {
  const now = performance.now();
  const vx = (e.clientX - drag.lastX) / Math.max(1, now - drag.lastT) * 16;
  drag.lastX = e.clientX;
  drag.lastT = now;
  drag.tilt += (Math.max(-30, Math.min(30, vx * 2.2)) - drag.tilt) * 0.3;
  const pile = drag.pile;
  const pad = 46;
  const over = e.clientX > pile.left - pad && e.clientX < pile.right + pad && e.clientY > pile.top - pad && e.clientY < pile.bottom + pad;
  if (over !== drag.over) {
    drag.over = over;
    $('#discard-pile').classList.toggle('drop-hot', over);
    if (over) sfx.pick();
  }
  drag.ghost.style.transform = `translate(${e.clientX - drag.offX}px, ${e.clientY - drag.offY}px) rotate(${drag.tilt}deg) scale(${over ? 1.12 : 1.06})`;
}

// Ghost cards glide back to their slots in the hand.
function snapBack() {
  const ghost = drag.ghost;
  const ids = drag.ids || [];
  resetDragState();
  if (!ghost) return;
  [...ghost.children].forEach((card, i) => {
    const src = $(`#hand .card[data-id="${ids[i]}"]`);
    const from = card.getBoundingClientRect();
    const to = src?.getBoundingClientRect();
    if (!to) return;
    card.animate(
      [{ transform: 'none' }, { transform: `translate(${to.left - from.left}px, ${to.top - from.top}px) rotate(${-drag.tilt}deg) scale(${to.width / from.width})` }],
      { duration: 320, easing: 'cubic-bezier(.3,1.4,.5,1)', fill: 'forwards' },
    );
  });
  // a timer rather than animation.finished, which stalls in background tabs
  setTimeout(() => {
    ghost.remove();
    // a new drag may have started meanwhile: only un-hide the cards this one took
    for (const id of ids) $(`#hand .card[data-id="${id}"]`)?.classList.remove('drag-src');
  }, 340);
}

function resetDragState() {
  $('#discard-pile').classList.remove('drop-ready', 'drop-hot');
  document.body.classList.remove('dragging');
  drag.active = false;
  drag.el = null;
  drag.over = false;
}

function endDrop() {
  if (!G.drop) return;
  clearTimeout(G.drop.timer);
  G.drop.ghost.remove();
  G.drop = null;
  for (const el of $$('#hand .drag-src')) el.classList.remove('drag-src');
}

async function dropOnPile() {
  const ghost = drag.ghost;
  const ids = drag.ids;
  resetDragState();
  // park the ghost on the pile while the play goes through (pickers may open)
  const pile = pileRect();
  ghost.style.transition = 'transform .18s ease-out';
  ghost.style.transform = `translate(${pile.left + (pile.width - drag.w) / 2}px, ${pile.top + (pile.height - drag.h) / 2}px) rotate(0deg) scale(1)`;
  await new Promise(res => setTimeout(res, 190));
  const rects = new Map([...ghost.children].map((c, i) => [ids[i], c.getBoundingClientRect()]));
  for (const [i, c] of [...ghost.children].entries()) c.dataset.id = ids[i];
  G.drop = { ghost, rects, timer: 0 };
  const ok = await playCards(ids);
  if (!ok) {
    if (G.drop?.ghost === ghost) G.drop = null;
    drag.ghost = ghost;
    drag.ids = ids;
    snapBack();
    return;
  }
  // safety net in case the play events never reach us; started only now, so the
  // color/target pickers can take as long as they like
  if (G.drop?.ghost === ghost) G.drop.timer = setTimeout(endDrop, 2000);
}

function wireDrag() {
  const hand = $('#hand');
  const clearHover = () => {
    for (const c of $$('#hand .card')) {
      c.style.removeProperty('--part');
      c.style.removeProperty('--rx');
      c.style.removeProperty('--ry');
      c.style.removeProperty('--mx');
      c.style.removeProperty('--my');
    }
  };

  hand.addEventListener('pointerdown', e => {
    const card = e.target.closest('.card');
    if (!card || e.button !== 0 || drag.active || G.drop || G.peek) return;
    clearHover();
    drag.el = card;
    drag.x0 = e.clientX;
    drag.y0 = e.clientY;
  });
  document.addEventListener('pointermove', e => {
    if (!drag.el) return;
    if (!drag.active) {
      if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 10) return;
      startDrag(e);
      if (!drag.active) return;
    }
    e.preventDefault();
    moveDrag(e);
  }, { passive: false });
  const finish = e => {
    if (!drag.el) return;
    if (!drag.active) { drag.el = null; return; }
    G.justDragged = true;
    setTimeout(() => { G.justDragged = false; }, 0);
    if (e.type === 'pointerup' && drag.over) dropOnPile();
    else snapBack();
  };
  document.addEventListener('pointerup', finish);
  document.addEventListener('pointercancel', finish);

  // 3D tilt, mouse-tracking specular glare, and neighbor-parting hand fan (desktop mouse only)
  let hoveredCard = null;
  const applyPart = card => {
    const cards = [...hand.children];
    if (hand.classList.contains('rows') || cards.length < 2) return;
    const idx = cards.indexOf(card);
    if (idx < 0) return;
    const gap = parseFloat(hand.style.getPropertyValue('--gap')) || 0;
    const push1 = Math.min(20, Math.max(10, Math.abs(gap) * 0.42 + 8));
    const push2 = push1 * 0.38;
    cards.forEach((c, i) => {
      const d = i - idx;
      if (d === -1) c.style.setProperty('--part', `${(-push1).toFixed(1)}px`);
      else if (d === 1) c.style.setProperty('--part', `${push1.toFixed(1)}px`);
      else if (d === -2) c.style.setProperty('--part', `${(-push2).toFixed(1)}px`);
      else if (d === 2) c.style.setProperty('--part', `${push2.toFixed(1)}px`);
      else c.style.removeProperty('--part');
    });
  };
  hand.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || drag.active) return;
    const card = e.target.closest('.card');
    if (!card) return;
    if (card !== hoveredCard) {
      hoveredCard = card;
      if (!motionStill()) applyPart(card);
    }
    const r = card.getBoundingClientRect();
    const px = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    const py = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
    card.style.setProperty('--rx', `${((0.5 - py) * 16).toFixed(1)}deg`);
    card.style.setProperty('--ry', `${((px - 0.5) * 16).toFixed(1)}deg`);
    card.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
    card.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
  });
  hand.addEventListener('pointerout', e => {
    const card = e.target.closest('.card');
    if (card && !card.contains(e.relatedTarget)) {
      for (const v of ['--rx', '--ry', '--mx', '--my']) card.style.removeProperty(v);
    }
  });
  hand.addEventListener('pointerleave', () => {
    hoveredCard = null;
    clearHover();
  });
}

// ================================================================
// player input
// ================================================================

function cantPlayReason(g, card) {
  if (g.current !== me()) return t(g.settings.jumpIn ? 'reason.notTurnJump' : 'reason.notTurn');
  if (g.drawn !== null) return t('reason.onlyDrawn');
  if (g.pending.type === 'wildColor') return t('reason.takeUntil', { color: colorName(g.pending.color) });
  if (g.pending.count > 0) return t(g.settings.stacking ? 'reason.stack' : 'reason.take', { n: g.pending.count });
  const top = g.top;
  const value = isNaN(Number(top.value)) ? t(`value.${top.value}`) : top.value;
  return t('reason.noMatch', { card: cardName(card), color: colorName(g.color), value });
}

// Multi-card play: tapping a card that has same-value twins selects it and lights up the
// twins; tap twins to add them (the order picked is the order played, so the last one
// sets the color), then "Play n cards". Tapping the first card again cancels.
function renderSel() {
  const sel = G.sel;
  const hand = sh.state?.game?.hand || [];
  for (const el of $$('#hand .card')) {
    const id = Number(el.dataset.id);
    const pos = sel ? sel.ids.indexOf(id) : -1;
    el.classList.toggle('selected', pos >= 0);
    if (pos >= 0) el.dataset.order = pos + 1;
    else delete el.dataset.order;
    el.classList.toggle('twin', Boolean(sel) && pos < 0 && hand.some(c => c.id === id && c.value === sel.value));
    el.setAttribute('aria-pressed', String(pos >= 0));
  }
  $('#hand').classList.toggle('selecting', Boolean(sel));
  $('.dock').classList.toggle('selecting', Boolean(sel));
  $('#btn-multi').classList.toggle('hidden', !sel);
  $('#btn-multi-cancel').classList.toggle('hidden', !sel);
  if (sel) setLabel($('#btn-multi'), t('multi.play', { n: sel.ids.length }));
  const g = sh.state?.game;
  if (g) {
    const myP = g.players.find(p => p.id === me());
    const myTurn = g.phase === 'play' && g.current === me();
    renderStatus(g, myP, myTurn);
    renderActions(g, myP, myTurn);
  }
}

function clearSel() {
  if (!G.sel) return;
  G.sel = null;
  renderSel();
}

async function onCardClick(el) {
  const g = sh.state?.game;
  if (!g || g.phase !== 'play' || !g.hand) return;
  const id = Number(el.dataset.id);
  const card = g.hand.find(c => c.id === id);
  if (!card) return;
  const sel = G.sel;
  if (sel && card.value === sel.value) {
    if (id === sel.ids[0]) return clearSel();
    const i = sel.ids.indexOf(id);
    if (i >= 0) sel.ids.splice(i, 1);
    else sel.ids.push(id);
    sfx.pick();
    return renderSel();
  }
  G.sel = null;
  const sameValue = c => g.settings.multiPlay && c.value === card.value;
  // a same-number card that can't lead can still ride along with one that can
  const first = g.playable.includes(id) ? card : g.hand.find(c => sameValue(c) && g.playable.includes(c.id));
  if (!first) {
    renderSel();
    el.classList.remove('nope');
    void el.offsetWidth;
    el.classList.add('nope');
    sfx.error();
    sh.toast(cantPlayReason(g, card), 'error', 1800);
    return;
  }
  if (G.busy) return;
  if (g.hand.some(c => sameValue(c) && c.id !== first.id)) {
    G.sel = { value: first.value, ids: first.id === id ? [id] : [first.id, id] };
    sfx.pick();
    return renderSel();
  }
  await playCards([first.id]);
}

async function playCards(ids, extra = {}) {
  const g = sh.state?.game;
  const first = g?.hand?.find(c => c.id === ids[0]);
  if (!first || G.busy) return false;
  const opts = { cardIds: ids, uno: Boolean(extra.uno || G.unoArmed) };
  // a blank card: what it does, then on whom, then (like any wild) its color
  let effect = first.value === 'blank' ? BLANK_RULES[g.settings.blankRule] : null;
  if (effect === 'choice') {
    effect = await pickBlank();
    if (!effect) return false;
    opts.blank = effect;
  }
  if (effect === 'draw20' || (effect === 'swapWith' && g.hand.length > ids.length)) {
    const target = await pickTarget(effect === 'draw20' ? 'modal.draw20Who' : 'modal.swapWith');
    if (!target) return false;
    opts.target = target;
  }
  if (first.color === 'wild') {
    const color = await pickColor(g.hand, ids, g.colors);
    if (!color) return false;
    opts.color = color;
  }
  clearSel();
  G.busy = true;
  let ok = await sh.act('play', opts, { quiet: err => err.code === 'pickColor' && err.params?.flip });
  if (ok instanceof Error) {
    // the Flip turned up a wild: its color is ours to pick, from the new side
    const color = await pickColor([], [], ok.params.colors, true);
    ok = color ? await sh.act('play', { ...opts, flipColor: color }) : false;
  }
  G.busy = false;
  // UNO! was pressed after this play had already gone out without it
  const late = G.unoLate && !opts.uno;
  G.unoLate = false;
  if (ok) G.unoArmed = false;
  if (ok && late) sh.act('uno', {}, { quiet: () => true }); // harmless if it wasn't needed
  return ok;
}

function pickColor(hand, played, colors, flip = false) {
  const counts = Object.fromEntries(colors.map(c => [c, 0]));
  for (const c of hand) if (!played.includes(c.id) && counts[c.color] !== undefined) counts[c.color]++;
  $('#color-title').textContent = t(flip ? 'modal.pickColorFlip' : 'modal.pickColor');
  $('#modal-color .color-grid').innerHTML = colors.map(col => `
    <button data-color="${col}" class="cbtn ${col}" type="button">
      <b>${esc(cap(colorName(col)))}</b>${flip ? '' : `<small>${esc(t('picker.inHand', { n: counts[col] }))}</small>`}
    </button>`).join('');
  return openPicker('color');
}

// One tile per effect: its mark, its name, what it does
const fxTile = fx => `<span class="fx-ico fx-${fx}" aria-hidden="true">${blankGlyph(fx)}</span><span class="fx-txt"><b>${esc(t(`blank.${fx}`))}</b><small>${esc(t(`blank.${fx}.desc`))}</small></span>`;

function pickBlank() {
  $('#fx-grid').innerHTML = BLANK_RULES.slice(1).map(fx => `<button class="fx-tile" type="button" data-fx="${fx}">${fxTile(fx)}</button>`).join('');
  return openPicker('blank');
}

function pickTarget(title = 'modal.swapWith') {
  const g = sh.state.game;
  $('#target-title').textContent = t(title);
  $('#target-list').innerHTML = g.players.filter(p => p.id !== me() && !p.place).map(p => {
    const m = sh.member(p.id);
    return `<button class="btn" type="button" data-target="${p.id}">${avatarHtml(m)}<span class="nm">${esc(m?.name ?? '?')}</span><span class="cnt">${esc(t('cards.count', { n: p.count }))}</span></button>`;
  }).join('');
  return openPicker('target');
}

// A dialog that answers with a value, or with null when it is closed any other way.
function openPicker(name) {
  if (G.pickResolve) G.pickResolve(null);
  sh.openModal(name);
  return new Promise(resolve => {
    G.pickResolve = value => {
      G.pickResolve = null;
      sh.closeModal(name);
      resolve(value);
    };
  });
}

function onModalClose(name) {
  if ((name === 'color' || name === 'target' || name === 'blank') && G.pickResolve) {
    const resolve = G.pickResolve;
    G.pickResolve = null;
    resolve(null);
  }
}

// ================================================================
// results and scoreboard
// ================================================================

function maybeShowResults(g, boot) {
  if (g.phase === 'play') {
    if (G.resultsKey) { sh.closeModal('results'); G.resultsKey = null; }
    clearTimeout(G.resultsTimer);
    return;
  }
  const key = `${g.id}:${g.round}:${g.phase}`;
  if (G.resultsKey === key) {
    if (sh.isOpen('results') && G.resultsView === 'results') renderResultsActions();
    return;
  }
  G.resultsKey = key;
  clearTimeout(G.resultsTimer);
  sh.closeModal('color');
  sh.closeModal('target');
  if (sh.isOpen('rotate')) skipRotate();
  G.sel = null;
  G.resultsTimer = setTimeout(() => showResults(!boot), boot ? 50 : 1500);
}

function scoreRows(ids, scores, target, extra = () => '') {
  const max = Math.max(1, target || Math.max(...ids.map(id => scores[id] || 0)));
  return ids.map(id => {
    const m = sh.member(id);
    const sc = scores[id] || 0;
    return `<tr data-id="${id}">
      <td><div class="who">${avatarHtml(m, 'sm')}<span>${esc(m?.name ?? t('someone'))}${id === me() ? esc(t('res.youSuffix')) : ''}</span></div></td>
      ${extra(id)}
      <td class="num">${sc}<div class="score-bar"><i style="width:${Math.min(100, (sc / max) * 100)}%"></i></div></td>
    </tr>`;
  }).join('');
}

const bonusChips = list => (list || []).map(b => `<span class="bonus-chip">${ic(BONUS_ICON[b.kind] || 'sparkles')}+${b.points}</span>`).join('');

function showResults(celebrate) {
  const s = sh.state;
  const g = s?.game;
  if (!g || g.phase === 'play') return;
  G.resultsView = 'results';
  const r = g.roundResult;
  const body = $('#results-body');
  const shown = innerWidth < 480 ? 8 : 16;   // cards left in a hand, as mini cards
  if (!r) {
    body.innerHTML = `<p class="results-title">${esc(t('res.gameOverTitle'))}</p><p class="results-sub">${esc(t('res.notEnough'))}</p>`;
  } else {
    const ids = Object.keys(r.scores).sort((a, b) => r.scores[b] - r.scores[a]);
    const champ = ids[0];
    const target = g.settings.targetScore;
    const won = r.gameOver ? champ === me() : r.winner === me();
    const title = r.gameOver
      ? (won ? t('res.youWinGame') : t('res.winsGame', { name: sh.nameOf(champ) }))
      : (won ? t('res.youWonRound', { n: g.round }) : t('res.wonRound', { name: sh.nameOf(r.winner), n: g.round }));
    const sub = r.gameOver
      ? t('res.final', { pts: r.scores[champ] }) + (target ? t('res.targetSuffix', { target }) : '')
      : r.loser ? t('res.lastSub', { name: sh.nameOf(r.loser), target }) : t('res.roundSub', { pts: r.points, target });
    const awarded = r.awarded || { [r.winner]: r.points };
    body.innerHTML = `
      <p class="results-title">${icon('trophy')}${esc(title)}</p>
      <p class="results-sub">${esc(sub)}</p>
      <table class="results-table"><tbody>
        ${scoreRows(ids, r.scores, target, id => {
          const left = r.hands[id] || [];
          const place = r.ranking ? r.ranking.indexOf(id) + 1 : 0;
          const cards = left.length
            ? `<div class="left-cards">${left.slice(0, shown).map(c => createCard(c).outerHTML).join('')}${left.length > shown ? `<small>+${left.length - shown}</small>` : ''}</div>`
            : `<span class="out">${esc(place ? t('seat.place', { n: place }) : t('res.out'))}</span>`;
          const bonus = (r.bonuses?.[id] || []).reduce((sum, b) => sum + b.points, 0);
          const gained = (awarded[id] || 0) + bonus;
          return `<td>${cards}${bonus ? `<div class="bonus-row">${bonusChips(r.bonuses[id])}</div>` : ''}</td><td class="num gain">${id in awarded || bonus ? `+${gained}` : ''}</td>`;
        })}
      </tbody></table>`;
    $$('#results-body tr').forEach(tr => tr.classList.toggle('winner', tr.dataset.id === r.winner));
    if (celebrate && (won || r.gameOver && champ === me())) vfx.confetti(r.gameOver ? 4000 : 2000);
  }
  renderResultsActions();
  sh.openModal('results');
}

function renderResultsActions() {
  const g = sh.state?.game;
  const box = $('#results-actions');
  if (!g || G.resultsView !== 'results') return;
  const over = g.phase === 'gameOver';
  let html = `<button class="btn ghost" type="button" data-close>${esc(t('res.viewTable'))}</button>`;
  if (sh.isHost()) {
    html += over
      ? `<button class="btn" type="button" data-host="lobby">${esc(t('res.lobby'))}</button><button class="btn primary" type="button" data-host="start">${esc(t('res.again'))}</button>`
      : `<button class="btn primary" type="button" data-host="nextRound">${esc(t('res.next'))}</button>`;
  } else {
    html += `<p class="muted small" style="width:100%;margin:0">${esc(t(over ? 'res.waitNew' : 'res.waitNext', { name: sh.hostName() }))}</p>`;
  }
  box.innerHTML = html;
}

function showScoreboard() {
  const g = sh.state?.game;
  if (!g) return;
  G.resultsView = 'scores';
  const players = g.players.slice().sort((a, b) => b.score - a.score);
  const scores = Object.fromEntries(g.players.map(p => [p.id, p.score]));
  const target = g.settings.targetScore;
  $('#results-body').innerHTML = `
    <p class="results-title">${icon('trophy')}${esc(t('menu.scores'))}</p>
    <p class="results-sub">${esc(target ? t('sb.subTarget', { n: g.round, target }) : t('sb.subSingle', { n: g.round }))}</p>
    <table class="results-table"><tbody>${scoreRows(players.map(p => p.id), scores, target, p => `<td class="num muted">${esc(t('cards.count', { n: g.players.find(x => x.id === p).count }))}</td>`)}</tbody></table>
    ${rulesSummary(g.settings)}`;
  $('#results-actions').innerHTML = `<button class="btn primary" type="button" data-close>${esc(t('modal.close'))}</button>`;
  sh.openModal('results');
}

function rulesSummary(st) {
  const on = SETTINGS_UI
    .filter(s => s.type === 'bool' && st[s.key] && !(s.key === 'challenge' && st.stacking) && !(s.key === 'blank' && st.flip))
    .map(s => (s.key === 'blank' ? `${cardName({ color: 'wild', value: 'blank' })} (${t(`blank.${BLANK_RULES[st.blankRule]}`)})` : t(`set.${s.key}`)));
  const text = t('sb.rules', { list: on.length ? on.join(', ') : t('sb.classic'), n: st.unoPenalty })
    + (st.turnTimer ? t('sb.timer', { n: st.turnTimer }) : '');
  return `<p class="rules-summary">${esc(text)}</p>`;
}

// ================================================================
// phones held upright
// ================================================================
// Upright, a phone squeezes the table and puts your cards right under the buttons. Once per
// tab, a game in portrait suggests turning it; Android can lock it sideways (in fullscreen),
// elsewhere the hint goes away as soon as the phone is turned. It's remembered as soon as
// it's shown: a page reloaded while it's up doesn't get it again over the game. Whoever
// answers "keep it upright" is never asked again on this device.
let rotateShown = false;
try { rotateShown = sessionStorage.getItem('uno.rotateSkip') === '1' || localStorage.getItem('uno.upright') === '1'; } catch { /* ignore */ }

// (the shell calls this while it is still being built, before `sh` exists)
function updateRotateHint(on = false) {
  $('#modal-rotate [data-rotate="lock"]').classList.toggle('hidden', !screen.orientation?.lock);
  if (!sh) return;
  const show = Boolean(on) && touchScreen.matches && portrait.matches && !rotateShown && !sh.modalOpen();
  if (show) {
    rotateShown = true;
    try { sessionStorage.setItem('uno.rotateSkip', '1'); } catch { /* ignore */ }
    sh.openModal('rotate');
  } else if (sh.isOpen('rotate')) skipRotate();
}

async function lockLandscape() {
  try {
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen?.();
    await screen.orientation.lock('landscape');
  } catch {
    sh.toast(t('rotate.manual'), 'info', 3500);
  }
}

function skipRotate() {
  sh.closeModal('rotate');
}

// ================================================================
// language, screens, keyboard
// ================================================================

// Everything drawn from words is drawn again, quietly (no replayed sounds or animations).
function relabel() {
  G.sig = {};
  G.seats.clear();
  $('#seats').innerHTML = '';
  $('#hand').innerHTML = '';
  for (const ev of G.logEvents) logEvent(ev, false);
  const s = sh.state;
  if (s?.game) {
    const wasBooting = sh.app.booting;
    sh.app.booting = true;
    renderState(s);
    sh.app.booting = wasBooting;
  }
  if (sh.isOpen('results')) {
    if (G.resultsView === 'scores') showScoreboard();
    else showResults(false);
  }
}

function onScreen(name) {
  if (name !== 'game') updateRotateHint(false);
  else if (sh.state?.game?.phase === 'play') updateRotateHint(true);
  requestAnimationFrame(layoutHand);
}

function onEscape() {
  if (backsPop) { closeBacks(); return true; }
  if (G.sel) { clearSel(); return true; }
  return false;
}

function onKey(e) {
  const g = sh.state?.game;
  if (!g) return;
  switch (e.key.toLowerCase()) {
    case 'd': if (g.canDraw) askDraw($('#btn-draw'), false); break;
    case 'p': if (g.canPass) sh.act('pass'); break;
    case 'u': pressUno(); break;
    case 'c': if (g.canChallenge) sh.act('challenge'); break;
    case 's': cycleSort(); break;
    default: break;
  }
}

function cycleSort() {
  if (!sh.state?.game?.hand?.length) return;
  const hand = $('#hand');
  const before = motionStill() ? null : new Map($$('.card', hand).map(el => [Number(el.dataset.id), el.getBoundingClientRect()]));
  G.sortMode = SORT_MODES[(SORT_MODES.indexOf(G.sortMode) + 1) % SORT_MODES.length];
  store.set('uno.sort', G.sortMode);
  sfx.pick();
  const g = sh.state.game;
  renderHand(g, g.current === me() && g.phase === 'play');
  if (!before) return;
  for (const el of $$('.card', hand)) {
    const prev = before.get(Number(el.dataset.id));
    if (!prev) continue;
    const cur = el.getBoundingClientRect();
    const dx = prev.left - cur.left;
    const dy = prev.top - cur.top;
    if (Math.hypot(dx, dy) < 2) continue;
    const arc = parseFloat(el.style.getPropertyValue('--arc')) || 0;
    el.animate(
      [{ translate: `${dx}px ${dy + arc}px` }, { translate: `0 ${arc}px` }],
      { duration: 280, easing: 'cubic-bezier(.22,.9,.28,1)' },
    );
  }
}

function onSettingsFilled(settings) {
  const form = $('#settings-form');
  // challenge and stacking contradict each other; the draw-color challenge is Flip only
  form.elements.challenge.closest('.setting').classList.toggle('off', Boolean(settings.stacking));
  form.elements.challengeColor.closest('.setting').classList.toggle('hidden', !settings.flip);
  // blank cards are in the classic deck only
  const blankRow = form.elements.blank.closest('.setting');
  blankRow.classList.add('blank-row');
  blankRow.classList.toggle('hidden', Boolean(settings.flip));
  const ruleRow = form.elements.blankRule.closest('.setting');
  ruleRow.classList.add('blank-row', 'blank-rule');
  const showRule = !settings.flip && settings.blank;
  ruleRow.classList.toggle('hidden', !showRule);
  // under the rule: the card itself, and what it does
  let preview = $('#blank-preview');
  if (!preview) {
    preview = document.createElement('div');
    preview.id = 'blank-preview';
    preview.className = 'blank-preview';
    ruleRow.after(preview);
  }
  preview.classList.toggle('hidden', !showRule);
  if (!showRule) return;
  const fx = BLANK_RULES[settings.blankRule] || 'choice';
  const sig = `${fx}|${document.documentElement.lang}`;
  if (preview.dataset.sig === sig) return;
  preview.dataset.sig = sig;
  setBlankRule(fx);
  const cardEl = createCard({ id: -1, color: 'wild', value: 'blank' });
  preview.innerHTML = `<span class="fx-txt"><b>${esc(t(`blank.${fx}`))}</b><small>${esc(t(`blank.${fx}.desc`))}</small></span>`;
  preview.prepend(cardEl);
}

// ================================================================
// wiring
// ================================================================

function askDraw(btn, ask = true) {
  const game = sh.state?.game;
  if (!game?.canDraw) return;
  // on a phone it's easy to hit Draw while meaning to play a card
  if (ask && touchScreen.matches && game.playable.length && !game.pending.count) {
    clearTimeout(G.drawAsk);
    if (!confirmTap(btn, t('confirm.draw'))) {
      G.drawAsk = setTimeout(() => { G.drawAsk = 0; }, 3000);
      return;
    }
  }
  sh.act('draw');
}

function wire() {
  // the color and the direction of play sit in the top bar, next to the room and the round
  $('.tb-code', $('#screen-game')).insertAdjacentHTML('afterend', '<span class="tb-break" aria-hidden="true"></span><span id="g-now" class="tb-now"></span>');
  $('#btn-multi-cancel').innerHTML = icon('close');
  wireDrag();
  $('#hand').addEventListener('click', e => {
    if (G.justDragged) return;
    const card = e.target.closest('.card');
    if (card && G.peek) togglePeek(); // tap a card to turn the hand back
    else if (card) onCardClick(card);
  });
  $('#hand').addEventListener('keydown', e => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.classList.contains('card')) {
      e.preventDefault();
      if (G.peek) togglePeek();
      else onCardClick(e.target);
    }
  });
  $('#btn-peek').addEventListener('click', togglePeek);
  $('#btn-sort').addEventListener('click', cycleSort);
  $('#draw-pile').addEventListener('click', () => { if (sh.state?.game?.canDraw) sh.act('draw'); });
  $('#btn-draw').addEventListener('click', e => askDraw(e.currentTarget));
  $('#btn-pass').addEventListener('click', () => sh.act('pass'));
  $('#btn-next').addEventListener('click', () => { const g = sh.state?.game; if (g) sh.act(g.phase === 'gameOver' ? 'start' : 'nextRound'); });
  $('#btn-challenge').addEventListener('click', () => sh.act('challenge'));
  $('#btn-uno').addEventListener('click', pressUno);
  $('#btn-multi').addEventListener('click', () => { if (G.sel) playCards(G.sel.ids.slice()); });
  $('#btn-multi-cancel').addEventListener('click', clearSel);

  $('#seats').addEventListener('click', e => {
    const c = e.target.closest('[data-catch]');
    if (c) return sh.act('catch', { target: c.dataset.catch });
    const seat = e.target.closest('.seat');
    if (seat) toggleBacks(seat);
  });
  $('#seats').addEventListener('keydown', e => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const b = e.target.closest('.backs');
    if (b) { e.preventDefault(); toggleBacks($(`#seats > .seat[data-id="${b.dataset.backs}"]`)); }
  });
  document.addEventListener('pointerdown', e => { if (!e.target.closest('.seat, .backs-pop')) closeBacks(); });

  $('#modal-color').addEventListener('click', e => {
    const b = e.target.closest('[data-color]');
    if (b && G.pickResolve) G.pickResolve(b.dataset.color);
  });
  $('#modal-blank').addEventListener('click', e => {
    const b = e.target.closest('[data-fx]');
    if (b && G.pickResolve) G.pickResolve(b.dataset.fx);
  });
  $('#modal-target').addEventListener('click', e => {
    const b = e.target.closest('[data-target]');
    if (b && G.pickResolve) G.pickResolve(b.dataset.target);
  });
  for (const b of $$('#modal-rotate [data-rotate]')) {
    b.addEventListener('click', () => {
      if (b.dataset.rotate === 'lock') return lockLandscape();
      try { localStorage.setItem('uno.upright', '1'); } catch { /* ignore */ }
      skipRotate();
    });
  }

  window.addEventListener('resize', layoutHand);
  // a mat that changed shape (window, keyboard, rotation) seats everyone again
  new ResizeObserver(() => { if (sh?.state?.game) renderSeats(sh.state, sh.state.game); }).observe($('#mat'));
  portrait.addEventListener?.('change', () => updateRotateHint(document.body.dataset.screen === 'game' && sh.state?.game?.phase === 'play'));
}

// ================================================================
// go
// ================================================================

// The shell moves the board out of its template first, so its buttons exist to be wired.
sh = createShell({
  game: 'uno',
  title: 'title.page',
  settings: SETTINGS_UI,
  hasEffects: true,
  menuExtras: [{ icon: 'trophy', label: () => t('menu.scores'), show: s => Boolean(s?.game), run: showScoreboard }],
  onState: renderState,
  onScreen,
  onRelabel: relabel,
  onSettingsFilled,
  onModalClose,
  onEscape,
  onKey,
  anchorFor,
});
wire();
