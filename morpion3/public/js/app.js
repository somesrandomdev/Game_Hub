// 3 Pions Night (Three Men's Morris / Tapatan) client:
// Ludo Night's playful printed board, glossy pawns, yellow landing pads,
// smart 1-tap auto-slide, and compact 3-zone dock on top of shared/shell.js.

import { sfx } from '/shared/sound.js';
import { bubble, vibrate, motion } from '/shared/fx.js';
import * as vfx from '/shared/vfx.js';
import { $, $$, esc, avatarHtml, store } from '/shared/util.js';
import { t } from './i18n.js';
import { createShell } from '/shared/shell.js';

const SETTINGS_UI = [
  { key: 'target', hint: true, type: 'select', options: [[1, () => t('opt.oneRound')], [3, () => t('opt.wins', { n: 3 })], [5, () => t('opt.wins', { n: 5 })]] },
  { key: 'diagonals', hint: true, type: 'bool' },
  { key: 'turnTimer', hint: true, type: 'select', options: [[0, () => t('opt.off')], ...[15, 30, 60].map(n => [n, () => t('opt.seconds', { n })])] },
];

// Comfortable inset so corner pawns & edge player chips never crowd each other
const COORDS = [
  [54, 54], [150, 54], [246, 54],
  [54, 150], [150, 150], [246, 150],
  [54, 246], [150, 246], [246, 246],
];

// Sculpted glossy 3D Ludo pawn geometry (24x32 viewBox)
const PAWN_INNER = '<path class="body" d="M12 2.2A5.2 5.2 0 0 1 15.07 11.6H16A1.4 1.4 0 0 1 17.4 13 1.4 1.4 0 0 1 16 14.4H15.1C14.9 17.4 16.2 20.6 17.7 23.4 18.4 24.7 18.5 25.7 18.6 26.6H19.2Q20.8 26.6 20.8 28.2V28.8Q20.8 30.4 19.2 30.4H4.8Q3.2 30.4 3.2 28.8V28.2Q3.2 26.6 4.8 26.6H5.4C5.5 25.7 5.6 24.7 6.3 23.4 7.8 20.6 9.1 17.4 8.9 14.4H8A1.4 1.4 0 0 1 6.6 13 1.4 1.4 0 0 1 8 11.6H8.93A5.2 5.2 0 0 1 12 2.2Z"/><path class="shade" d="M14.8 14.8c-.1 3.1 1.1 6.2 2.5 8.8.7 1.2.8 2.2.9 3h1q1.1 0 1.1 1.1v.6q0 1.1-1.1 1.1H12c3.5 0 4.5-1.1 4.2-2.6-1-3.1-2.6-7.6-2.5-12z"/><path class="rim" d="M7.6 12.6h8.8a.6.6 0 0 1 .6.6.6.6 0 0 1-.6.6H7.6a.6.6 0 0 1-.6-.6.6.6 0 0 1 .6-.6z"/><ellipse class="shine" cx="9.8" cy="5.5" rx="2.2" ry="1.35" transform="rotate(-30 9.8 5.5)"/><circle class="shine-dot" cx="8.6" cy="7.9" r=".75"/><path class="rim" d="M9.4 16.5c-.3 2.5-1 5-2 7.2-.2.5.4.9.8.4 1-2.1 1.7-4.7 2-7.3.1-.6-.7-.8-.8-.3z"/>';
const pawnSvg = (cls, col) => `<svg class="pawn${cls ? ` ${cls}` : ''}"${col ? ` style="--pc:${col}"` : ''} viewBox="0 0 24 32" aria-hidden="true">${PAWN_INNER}</svg>`;

const INTRO_KEY = 'gn.morpion3.intro';

const G = {
  room: null,
  gameId: null,
  lastSeq: 0,
  logEvents: [],
  sel: null,
  resultsKey: null,
  timerRaf: 0,
  prevTurn: false,
  artSig: '',
  dockPawnSig: '',
  introShown: false,
};

let sh;
const game = () => sh.state?.game;
const me = () => sh.me();
const now = () => Date.now() + sh.skew;
const fxOn = () => !motion.reduced && !document.hidden;

function hydrateLogo() {
  for (const el of $$('.logo-pawns .lp')) {
    if (!el.firstChild) el.innerHTML = pawnSvg('', '');
  }
}

function ensureNodes() {
  const box = $('#nodes');
  if (box.children.length === 9) return;
  box.innerHTML = COORDS.map(([x, y], i) => (
    `<button class="node" type="button" data-i="${i}" style="left:${(x / 3).toFixed(2)}%;top:${(y / 3).toFixed(2)}%" aria-label="${i + 1}"></button>`
  )).join('');
}

function renderBoardArt(g, litTargets) {
  const sig = `${g.diagonals}|${(g.winLine || []).join(',')}|${G.sel ?? ''}|${litTargets.join(',')}`;
  if (sig === G.artSig) return;
  G.artSig = sig;

  const parts = [
    '<rect class="b-frame" x="6" y="6" width="288" height="288" rx="22"/>',
    '<rect class="track-halo" x="54" y="54" width="192" height="192" rx="4"/>',
    '<line class="track-halo" x1="150" y1="54" x2="150" y2="246"/>',
    '<line class="track-halo" x1="54" y1="150" x2="246" y2="150"/>',
  ];
  if (g.diagonals) {
    parts.push('<line class="track-halo" x1="54" y1="54" x2="246" y2="246"/>');
    parts.push('<line class="track-halo" x1="246" y1="54" x2="54" y2="246"/>');
  }
  parts.push(
    '<rect class="track" x="54" y="54" width="192" height="192" rx="4"/>',
    '<line class="track" x1="150" y1="54" x2="150" y2="246"/>',
    '<line class="track" x1="54" y1="150" x2="246" y2="150"/>',
  );
  if (g.diagonals) {
    parts.push('<line class="track" x1="54" y1="54" x2="246" y2="246"/>');
    parts.push('<line class="track" x1="246" y1="54" x2="54" y2="246"/>');
  }

  // Highlight legal tracks from selected pawn in bright gold with crisp dark outline
  if (G.sel !== null && litTargets.length) {
    const [x1, y1] = COORDS[G.sel];
    for (const dest of litTargets) {
      const [x2, y2] = COORDS[dest];
      parts.push(`<line class="lit-halo" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`);
    }
    for (const dest of litTargets) {
      const [x2, y2] = COORDS[dest];
      parts.push(`<line class="lit-track" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`);
    }
  }

  // Glowing golden beam drawing smoothly across the 3 winning pawns
  if (g.winLine && g.winLine.length === 3) {
    const [x1, y1] = COORDS[g.winLine[0]];
    const [x2, y2] = COORDS[g.winLine[2]];
    parts.push(`<line class="win-halo" pathLength="1" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`);
    parts.push(`<line class="win-beam" pathLength="1" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`);
  }

  // Soft cream-tinted circular spots
  COORDS.forEach(([x, y], i) => {
    const isCenter = i === 4;
    parts.push(`<circle class="spot${isCenter ? ' center' : ''}" cx="${x}" cy="${y}" r="16"/>`);
    parts.push(`<circle class="spot-in" cx="${x}" cy="${y}" r="7"/>`);
  });

  $('#board-art').innerHTML = parts.join('');
}

function renderChips(g) {
  const pMe = g.players.find(p => p.id === me()) || g.players[0];
  const pOpp = g.players.find(p => p.id !== pMe?.id);
  const paint = (el, p, isMe) => {
    if (!p) {
      el.classList.add('empty');
      el.innerHTML = '';
      return;
    }
    el.classList.remove('empty');
    const m = sh.member(p.id);
    const col = sh.colorOf(p.id);
    const active = g.phase === 'play' && g.current === p.id;
    el.style.setProperty('--pc', col);
    el.classList.toggle('me', isMe);
    el.classList.toggle('turn', active);
    const dots = [0, 1, 2].map(k => `<i class="yn-dot${k >= p.left ? ' placed' : ''}" style="--pc:${col}"></i>`).join('');
    const html = `${avatarHtml(m, 'sm')}<span class="yn-text">${esc(sh.nameOf(p.id))}</span><span class="yn-dots" aria-hidden="true">${dots}</span>`;
    if (el.dataset.html !== html) {
      el.dataset.html = html;
      el.innerHTML = html;
    }
  };
  paint($('#chip-opp'), pOpp, false);
  paint($('#chip-me'), pMe, pMe?.id === me());
}

function renderBoard(g) {
  ensureNodes();
  renderChips(g);

  const placing = g.myTurn && g.legal.some(m => m.type === 'place');
  if (!g.myTurn || g.phase !== 'play' || placing) {
    G.sel = null;
  } else if (G.sel !== null && !g.legal.some(m => m.type === 'move' && m.from === G.sel)) {
    G.sel = null;
  }

  const placeTargets = new Set(placing ? g.legal.map(m => m.to) : []);
  const selectable = new Set(!placing && g.myTurn ? g.legal.map(m => m.from) : []);
  const moveTargetsList = G.sel !== null ? g.legal.filter(m => m.from === G.sel).map(m => m.to) : [];
  const moveTargets = new Set(moveTargetsList);
  const winSet = new Set(g.winLine || []);

  renderBoardArt(g, moveTargetsList);

  for (const el of $$('#nodes .node')) {
    const i = Number(el.dataset.i);
    const owner = g.board[i];
    el.classList.toggle('can-place', placeTargets.has(i));
    el.classList.toggle('selectable', selectable.has(i));
    el.classList.toggle('selected', G.sel === i);
    el.classList.toggle('target', moveTargets.has(i));
    el.classList.toggle('win', winSet.has(i));

    const sig = owner ? `${owner}:${sh.colorOf(owner)}` : '';
    if (el.dataset.owner !== sig) {
      el.dataset.owner = sig;
      if (!owner) el.innerHTML = '';
      else el.innerHTML = `<span class="pawn-wrap"><i class="p-shadow" aria-hidden="true"></i>${pawnSvg('p-body', sh.colorOf(owner))}</span>`;
    }
  }
}

function triggerLandRipple(el, color) {
  if (!el || !fxOn()) return;
  el.style.setProperty('--ripple-col', color || '#ffcc00');
  el.classList.remove('land-ripple');
  void el.offsetWidth;
  el.classList.add('land-ripple');
  setTimeout(() => el.classList.remove('land-ripple'), 520);
}

function animateSlide(from, to, color) {
  if (!fxOn()) return;
  const fromEl = $(`#nodes .node[data-i="${from}"]`);
  const toEl = $(`#nodes .node[data-i="${to}"]`);
  const body = toEl?.querySelector('.p-body');
  if (!fromEl || !toEl || !body) return;
  const fr = fromEl.getBoundingClientRect();
  const tr = toEl.getBoundingClientRect();
  const dx = fr.left - tr.left;
  const dy = fr.top - tr.top;
  const lean = dx < 0 ? 6 : dx > 0 ? -6 : 0;
  body.animate([
    { transform: `translate(${dx}px, ${dy}px) scale(1, 1) rotate(0deg)` },
    { transform: `translate(${dx * 0.48}px, ${dy * 0.48 - 18}px) scale(1.09, 1.09) rotate(${lean}deg)`, offset: 0.46 },
    { transform: 'translate(0, 2px) scale(1.13, 0.87) rotate(0deg)', offset: 0.82 },
    { transform: 'translate(0, -3px) scale(.97, 1.04) rotate(0deg)', offset: 0.93 },
    { transform: 'translate(0, 0) scale(1, 1) rotate(0deg)' },
  ], { duration: 290, easing: 'cubic-bezier(.22, .85, .32, 1)' });
  setTimeout(() => triggerLandRipple(toEl, color), 210);
}

function animateDrop(to, color) {
  if (!fxOn()) return;
  const nodeEl = $(`#nodes .node[data-i="${to}"]`);
  const body = nodeEl?.querySelector('.p-body');
  if (!body) return;
  body.animate([
    { transform: 'translateY(-54px) scale(.92, 1.2)', opacity: 0 },
    { transform: 'translateY(0) scale(1.16, .82)', offset: 0.62, opacity: 1 },
    { transform: 'translateY(-10px) scale(.95, 1.06)', offset: 0.8, opacity: 1 },
    { transform: 'translateY(2px) scale(1.04, .96)', offset: 0.92, opacity: 1 },
    { transform: 'none', opacity: 1 },
  ], { duration: 360, easing: 'cubic-bezier(.22, .85, .32, 1)' });
  setTimeout(() => triggerLandRipple(nodeEl, color), 205);
}

function renderDockPawn(g, justMyTurn) {
  const el = $('#dock-pawn');
  const activeId = g.phase === 'play' ? g.current : g.roundResult?.winner || null;
  const isDraw = g.phase !== 'play' && !activeId;
  const ready = g.phase === 'play' && g.myTurn;
  const col = activeId ? sh.colorOf(activeId) : '';
  const sig = isDraw ? `draw:${g.players.map(p => sh.colorOf(p.id)).join(',')}` : `pawn:${col}`;

  el.classList.toggle('ready', ready);
  el.classList.toggle('draw', isDraw);
  el.style.setProperty('--pc', col || 'var(--gold)');

  if (G.dockPawnSig !== sig) {
    G.dockPawnSig = sig;
    if (isDraw) {
      el.innerHTML = g.players.map(p => pawnSvg('', sh.colorOf(p.id))).join('');
    } else {
      el.innerHTML = pawnSvg('', col);
    }
  }

  if (justMyTurn && fxOn()) {
    el.classList.remove('beckon');
    void el.offsetWidth;
    el.classList.add('beckon');
  } else if (!ready) {
    el.classList.remove('beckon');
  }
}

function renderSide(g, justMyTurn = false) {
  const dock = $('#control');
  dock.classList.toggle('my-turn', g.myTurn);
  dock.dataset.stage = g.phase === 'play' ? g.stage : 'over';
  dock.style.setProperty('--mine', sh.colorOf(me()));
  renderDockPawn(g, justMyTurn);

  const placing = g.stage === 'place';
  const statusEl = $('#status');
  const turnEl = $('#turn-line');

  if (g.phase === 'play') {
    const col = sh.colorOf(g.current);
    const label = g.myTurn ? t('turn.yours') : t('turn.other', { name: sh.nameOf(g.current, false) });
    turnEl.innerHTML = `<i class="dot" style="--pc:${col}"></i><span>${esc(label)}</span>`;
    statusEl.classList.toggle('quiet', !g.myTurn);
    if (g.myTurn) {
      statusEl.textContent = placing ? t('status.place') : G.sel !== null ? t('status.dest') : t('status.pick');
      $('#explain').textContent = placing ? t('explain.place') : G.sel !== null ? t('explain.dest') : t('explain.pick');
    } else {
      statusEl.textContent = t('status.wait', { name: sh.nameOf(g.current, false) });
      $('#explain').textContent = t('explain.wait');
    }
  } else {
    const winId = g.roundResult?.winner;
    const dotCol = winId ? sh.colorOf(winId) : 'var(--gold)';
    turnEl.innerHTML = `<i class="dot" style="--pc:${dotCol}"></i><span>${esc(t('side.firstTo', { n: g.settings.target }))}</span>`;
    statusEl.classList.remove('quiet');
    statusEl.textContent = g.phase === 'gameOver' ? t('status.gameOver') : t('status.roundOver');
    $('#explain').textContent = '';
  }

  const next = $('#btn-next');
  const canNext = sh.isHost() && g.phase !== 'play';
  next.classList.toggle('hidden', !canNext);
  next.textContent = g.phase === 'gameOver' ? t('btn.newMatch') : t('btn.nextRound');

  $('#target-pill').textContent = t('side.firstTo', { n: g.settings.target });
  const ranked = [...g.players].sort((a, b) => b.score - a.score);
  $('#standings').innerHTML = ranked.map((p, idx) => {
    const m = sh.member(p.id);
    const col = sh.colorOf(p.id);
    const isMe = p.id === me();
    const active = g.phase === 'play' && g.current === p.id;
    return `<li class="${isMe ? 'me' : ''}${active ? ' active' : ''}" data-id="${p.id}" style="--pc:${col}">
      <span class="rank">${idx + 1}</span>
      ${avatarHtml(m, 'sm')}
      <div class="st-main">
        <div class="st-name"><i class="dot" style="--pc:${col}"></i><span>${esc(sh.nameOf(p.id))}</span></div>
        <div class="st-sub">${esc(t('side.left', { n: p.left }))}</div>
      </div>
      <div class="st-score"><b>${p.score}</b><small>${esc(t('side.wins', { n: p.score }))}</small></div>
    </li>`;
  }).join('');
}

function logText(ev) {
  switch (ev.type) {
    case 'roundStart': return t('ev.roundStart', { round: ev.round, first: esc(sh.nameOf(ev.first)) });
    case 'place': return t('ev.place', { name: esc(sh.nameOf(ev.player)) });
    case 'move': return t('ev.move', { name: esc(sh.nameOf(ev.player)) });
    case 'timeout': return t('ev.timeout', { name: esc(sh.nameOf(ev.player)) });
    case 'leave': return t('ev.leave', { name: esc(sh.nameOf(ev.player)) });
    case 'roundOver': return t('ev.roundOver');
    default: return '';
  }
}

function processEvents(g, quiet) {
  for (const ev of g.events) {
    if (ev.seq <= G.lastSeq) continue;
    G.lastSeq = ev.seq;
    G.logEvents.push(ev);
    const line = logText(ev);
    if (line) sh.logLine(line, { dot: ev.player ? sh.colorOf(ev.player) : '' });
    if (quiet) continue;
    if (ev.type === 'place') {
      sfx.out();
      const col = sh.colorOf(ev.player);
      animateDrop(ev.to, col);
      const el = $(`#nodes .node[data-i="${ev.to}"]`);
      if (el && fxOn()) {
        const r = el.getBoundingClientRect();
        vfx.shockwave(r.left + r.width / 2, r.top + r.height / 2, col, { from: 8, to: r.width * 0.82, width: 4 });
      }
    } else if (ev.type === 'move') {
      sfx.land();
      animateSlide(ev.from, ev.to, sh.colorOf(ev.player));
    } else if (ev.type === 'roundOver') {
      if (ev.reason === 'line' && g.winLine) {
        const mid = $(`#nodes .node[data-i="${g.winLine[1]}"]`);
        if (mid) bubble(mid, t('bubble.line'), 'good');
      }
      if (ev.winner === me()) { sfx.win(); vfx.confetti(2500); }
      else if (ev.winner) sfx.lose();
    }
  }
}

function maybeShowIntro(g) {
  if (G.introShown || store.get(INTRO_KEY) || g.phase !== 'play') return;
  G.introShown = true;
  store.set(INTRO_KEY, 1);
  const col = sh.colorOf(me());
  $('#intro-you').innerHTML = `${pawnSvg('', col)}<span>${esc(t('intro.you'))}</span>`;
  sh.openModal('intro');
}

function maybeShowResults(g) {
  if (g.phase === 'play' || !g.roundResult) {
    G.resultsKey = null;
    sh.closeModal('results');
    return;
  }
  const key = `${g.id}:${g.round}:${g.phase}`;
  if (G.resultsKey === key) return;
  G.resultsKey = key;
  const r = g.roundResult;
  const title = !r.winner ? t('res.draw')
    : r.winner === me() ? t('res.youWin') : t('res.win', { name: sh.nameOf(r.winner, false) });
  const sub = t(`res.reason.${r.reason}`);
  const rows = [...g.players].sort((a, b) => b.score - a.score).map(p => `
    <tr class="${p.id === r.winner ? 'winner' : ''}${p.id === me() ? ' me' : ''}">
      <td class="who">${avatarHtml(sh.member(p.id), 'sm')}<span>${esc(sh.nameOf(p.id))}</span></td>
      <td class="num">${esc(t('side.wins', { n: p.score }))}</td>
    </tr>`).join('');
  $('#results-body').innerHTML = `
    <h2 class="results-title">${esc(title)}</h2>
    <p class="results-sub">${esc(sub)}</p>
    <table class="results-table"><tbody>${rows}</tbody></table>
    ${!sh.isHost() ? `<p class="muted small" style="margin-top:12px">${esc(t('res.waitHost', { name: sh.hostName() }))}</p>` : ''}`;
  const acts = [];
  if (sh.isHost()) {
    acts.push(`<button class="btn primary" type="button" data-host="${r.gameOver ? 'start' : 'nextRound'}">${esc(t(r.gameOver ? 'btn.newMatch' : 'btn.nextRound'))}</button>`);
    acts.push(`<button class="btn ghost" type="button" data-host="lobby">${esc(t('res.backLobby'))}</button>`);
  } else {
    acts.push(`<button class="btn ghost" type="button" data-close>${esc(t('modal.close'))}</button>`);
  }
  $('#results-actions').innerHTML = acts.join('');
  sh.openModal('results');
}

function tickTimer() {
  cancelAnimationFrame(G.timerRaf);
  const g = game();
  const bar = $('#timer');
  if (!g || g.phase !== 'play' || !g.settings.turnTimer) {
    bar.classList.add('hidden');
    return;
  }
  bar.classList.remove('hidden');
  const total = g.settings.turnTimer * 1000;
  const left = Math.max(0, g.turnStartedAt + total - now());
  bar.firstElementChild.style.transform = `scaleX(${(left / total).toFixed(4)})`;
  bar.classList.toggle('low', left < 5000);
  if (left > 0 && !sh.paused) G.timerRaf = requestAnimationFrame(tickTimer);
}

function onNodeClick(e) {
  const node = e.target.closest('.node');
  const g = game();
  if (!node || !g || !g.myTurn || g.phase !== 'play') return;
  const i = Number(node.dataset.i);
  const placing = g.legal.some(m => m.type === 'place');

  // Phase 1: tap any open circle to drop a pawn
  if (placing) {
    if (g.legal.some(m => m.type === 'place' && m.to === i)) sh.act('place', { to: i });
    return;
  }

  // Phase 2: tap a lit golden pad to complete the slide
  if (G.sel !== null && g.legal.some(m => m.type === 'move' && m.from === G.sel && m.to === i)) {
    const from = G.sel;
    G.sel = null;
    sh.act('move', { from, to: i });
    return;
  }

  // Phase 2: tap one of your movable pawns
  const movesFrom = g.legal.filter(m => m.type === 'move' && m.from === i);
  if (movesFrom.length === 1) {
    // Smart 1-tap auto-slide when there is only 1 open neighbor!
    G.sel = null;
    sh.act('move', { from: i, to: movesFrom[0].to });
    return;
  }
  if (movesFrom.length > 1) {
    G.sel = G.sel === i ? null : i;
    sfx.pick();
    renderBoard(g);
    renderSide(g);
    return;
  }

  G.sel = null;
  renderBoard(g);
  renderSide(g);
}

sh = createShell({
  game: 'morpion3',
  title: 'title.page',
  hasEffects: true,
  settings: SETTINGS_UI,
  anchorFor: id => $(`#standings li[data-id="${id}"] .avatar`),
  onState(s) {
    hydrateLogo();
    const g = s.game;
    if (sh.session !== G.room) {
      G.room = sh.session;
      G.gameId = null;
      G.lastSeq = 0;
      G.logEvents = [];
      G.sel = null;
      G.artSig = '';
      G.dockPawnSig = '';
      sh.clearLog();
    }
    if (!g) {
      cancelAnimationFrame(G.timerRaf);
      G.gameId = null;
      G.sel = null;
      sh.closeModal('results');
      return;
    }
    const boot = sh.app.booting;
    if (G.gameId !== g.id) {
      G.gameId = g.id;
      G.lastSeq = 0;
      G.sel = null;
      G.artSig = '';
      if (!boot) { G.logEvents = []; sh.clearLog(); }
    }
    const justMyTurn = g.myTurn && !G.prevTurn && !boot;
    sh.setRound(t('side.firstTo', { n: g.settings.target }));
    renderBoard(g);
    renderSide(g, justMyTurn);
    tickTimer();
    processEvents(g, boot || document.hidden);
    maybeShowResults(g);
    if (!boot) maybeShowIntro(g);
    if (justMyTurn) { sfx.turn(); vibrate(35); }
    G.prevTurn = g.myTurn;
    document.title = g.myTurn && document.hidden ? t('title.turn') : t('title.page');
  },
  onRelabel() {
    hydrateLogo();
    const g = game();
    if (!g) return;
    renderChips(g);
    renderSide(g);
    sh.clearLog();
    for (const ev of G.logEvents) {
      const line = logText(ev);
      if (line) sh.logLine(line, { dot: ev.player ? sh.colorOf(ev.player) : '' });
    }
  },
  onEscape() {
    if (G.sel !== null) { G.sel = null; renderBoard(game()); renderSide(game()); return true; }
    return false;
  },
});

hydrateLogo();
$('#nodes').addEventListener('click', onNodeClick);
$('#btn-next').addEventListener('click', () => {
  const g = game();
  if (g) sh.act(g.phase === 'gameOver' ? 'start' : 'nextRound');
});
