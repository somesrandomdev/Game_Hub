// Les Dames / International Draughts client: Ludo-style bright printed board,
// smart 1-tap auto-move, direct victim taps, smooth parabolic hop animations.

import { sfx } from '/shared/sound.js';
import { bubble, vibrate, motion } from '/shared/fx.js';
import * as vfx from '/shared/vfx.js';
import { $, $$, esc, avatarHtml, store, confirmTap } from '/shared/util.js';
import { t } from './i18n.js';
import { createShell } from '/shared/shell.js';

const SETTINGS_UI = [
  { key: 'variant', hint: true, type: 'select', options: [[0, () => t('opt.intl')], [1, () => t('opt.classic')]] },
  { key: 'target', hint: true, type: 'select', options: [[1, () => t('opt.oneGame')], [2, () => t('opt.wins', { n: 2 })], [3, () => t('opt.wins', { n: 3 })]] },
  { key: 'turnTimer', hint: true, type: 'select', options: [[0, () => t('opt.off')], ...[30, 60, 120].map(n => [n, () => t('opt.seconds', { n })])] },
];

const CROWN = '<svg class="crown" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 18h18v2.5H3V18zm0-2.5L5.2 6.8 9.6 11 12 4.5 14.4 11l4.4-4.2L21 15.5H3z" fill="#ffd54f" stroke="#1d1a16" stroke-width="1.8" stroke-linejoin="round"/></svg>';
const INTRO_KEY = 'gn.checkers.intro';

const G = {
  room: null,
  gameId: null,
  lastSeq: 0,
  logEvents: [],
  sel: null,
  boardSize: 0,
  flipped: false,
  resultsKey: null,
  timerRaf: 0,
  prevTurn: false,
  introShown: false,
};

let sh;
const game = () => sh.state?.game;
const me = () => sh.me();
const now = () => Date.now() + sh.skew;

function ensureBoard(size, flipped) {
  const box = $('#board');
  if (G.boardSize === size && G.flipped === flipped && box.children.length === size * size) return;
  G.boardSize = size;
  G.flipped = flipped;
  box.style.setProperty('--n', String(size));
  const cells = [];
  for (let vr = 0; vr < size; vr++) {
    for (let vc = 0; vc < size; vc++) {
      const r = flipped ? size - 1 - vr : vr;
      const c = flipped ? size - 1 - vc : vc;
      const dark = (r + c) % 2 === 1;
      cells.push(`<button class="sq${dark ? ' dark' : ''}" type="button" data-r="${r}" data-c="${c}" aria-label="${String.fromCharCode(65 + c)}${size - r}"></button>`);
    }
  }
  box.innerHTML = cells.join('');
}

const sqEl = (r, c) => $(`#board .sq[data-r="${r}"][data-c="${c}"]`);
const visualXY = (r, c, n, flipped) => {
  const vr = flipped ? n - 1 - r : r;
  const vc = flipped ? n - 1 - c : c;
  return [vc + 0.5, vr + 0.5];
};

function renderHints(g, targets) {
  const svg = $('#board-hints');
  svg.setAttribute('viewBox', `0 0 ${g.size} ${g.size}`);
  if (!G.sel || !g.myTurn || !targets.length) {
    svg.innerHTML = '';
    return;
  }
  const [x1, y1] = visualXY(G.sel[0], G.sel[1], g.size, g.mySide === 'b');
  const lines = targets.map(m => {
    const [x2, y2] = visualXY(m.to[0], m.to[1], g.size, g.mySide === 'b');
    const col = m.jumped ? '#ff6b6b' : '#ffe082';
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const ex = x2 - (dx / len) * 0.24;
    const ey = y2 - (dy / len) * 0.24;
    return `<line x1="${x1}" y1="${y1}" x2="${ex}" y2="${ey}" stroke="#1d1a16" stroke-width="0.22" stroke-linecap="round" stroke-dasharray="0.24 0.18" opacity="0.45"/>`
      + `<line x1="${x1}" y1="${y1}" x2="${ex}" y2="${ey}" stroke="${col}" stroke-width="0.14" stroke-linecap="round" stroke-dasharray="0.24 0.18"/>`;
  });
  svg.innerHTML = lines.join('');
}

function renderChips(g) {
  const mySide = g.mySide;
  const oppSide = mySide === 'w' ? 'b' : 'w';
  const startCount = g.intl ? 20 : 12;
  const pMe = g.players.find(p => p.side === mySide);
  const pOpp = g.players.find(p => p.side === oppSide);

  const drawChip = (el, p) => {
    if (!p) { el.innerHTML = ''; return; }
    const m = sh.member(p.id);
    const active = g.phase === 'play' && g.current === p.id;
    const other = g.players.find(x => x.id !== p.id);
    const captured = other ? Math.max(0, startCount - other.pieces) : 0;
    el.classList.toggle('active', active);
    el.innerHTML = `${avatarHtml(m, 'sm')}<span class="yn-dot ${p.side}"></span><span class="yn-name">${esc(sh.nameOf(p.id))}</span>${captured ? `<span class="yn-cap">+${captured}</span>` : ''}${sh.voiceTag(m)}`;
  };
  drawChip($('#chip-opp'), pOpp);
  drawChip($('#chip-me'), pMe);
}

function renderBoard(g) {
  const flipped = g.mySide === 'b';
  ensureBoard(g.size, flipped);

  if (!g.myTurn || g.phase !== 'play') {
    G.sel = null;
  } else if (g.chain) {
    G.sel = [g.chain.r, g.chain.c];
  } else if (G.sel) {
    const [sr, sc] = G.sel;
    if (!g.legal.some(m => m.from[0] === sr && m.from[1] === sc)) G.sel = null;
  }
  if (g.myTurn && !G.sel && g.mustCapture) {
    const origins = new Set(g.legal.map(m => `${m.from[0]},${m.from[1]}`));
    if (origins.size === 1) G.sel = [...g.legal[0].from];
  }

  const selectable = new Set(g.myTurn ? g.legal.map(m => `${m.from[0]},${m.from[1]}`) : []);
  const selectedMoves = (G.sel && g.myTurn) ? g.legal.filter(m => m.from[0] === G.sel[0] && m.from[1] === G.sel[1]) : [];
  const targets = new Map(selectedMoves.map(m => [`${m.to[0]},${m.to[1]}`, Boolean(m.jumped)]));
  // Show jumpable victims for the selected piece, or ALL mandatory victims before selecting
  const victimMoves = selectedMoves.length ? selectedMoves : (g.myTurn && g.mustCapture ? g.legal : []);
  const victims = new Set(victimMoves.filter(m => m.jumped).map(m => `${m.jumped[0]},${m.jumped[1]}`));
  const jumped = new Set((g.chain?.jumped || []).map(([r, c]) => `${r},${c}`));

  for (const el of $$('#board .sq')) {
    const r = Number(el.dataset.r);
    const c = Number(el.dataset.c);
    const key = `${r},${c}`;
    const p = g.board[r][c];
    const isSel = Boolean(G.sel && G.sel[0] === r && G.sel[1] === c);
    const isTarget = targets.has(key);
    el.classList.toggle('selectable', selectable.has(key));
    el.classList.toggle('selected', isSel);
    el.classList.toggle('target', isTarget);
    el.classList.toggle('cap', isTarget && targets.get(key));
    el.classList.toggle('victim', victims.has(key));
    el.classList.toggle('jumped', jumped.has(key));
    el.classList.toggle('last-from', Boolean(g.lastMove && g.lastMove.from[0] === r && g.lastMove.from[1] === c));
    el.classList.toggle('last-to', Boolean(g.lastMove && g.lastMove.to[0] === r && g.lastMove.to[1] === c));

    const sig = p || '';
    if (el.dataset.p !== sig) {
      el.dataset.p = sig;
      if (!p) el.innerHTML = '';
      else {
        const side = p.toLowerCase();
        const king = p === 'W' || p === 'B';
        el.innerHTML = `<span class="piece ${side}${king ? ' king' : ''}">${king ? CROWN : ''}</span>`;
      }
    }
  }
  renderHints(g, selectedMoves);
  renderChips(g);
}

function animatePieceMove(from, to, isCapture) {
  if (motion.reduced || document.hidden) return;
  const fromEl = sqEl(from[0], from[1]);
  const toEl = sqEl(to[0], to[1]);
  const piece = toEl?.querySelector('.piece');
  if (!fromEl || !toEl || !piece) return;
  const fr = fromEl.getBoundingClientRect();
  const tr = toEl.getBoundingClientRect();
  const dx = fr.left - tr.left;
  const dy = fr.top - tr.top;
  const lift = isCapture ? -34 : -18;
  piece.animate([
    { transform: `translate(${dx}px, ${dy}px) scale(1, 1)` },
    { transform: `translate(${dx * 0.5}px, ${dy * 0.5 + lift}px) scale(1.16, 1.12)`, offset: 0.48 },
    { transform: 'translate(0, 2px) scale(1.16, 0.84)', offset: 0.84 },
    { transform: 'translate(0, 0) scale(1, 1)' },
  ], { duration: isCapture ? 300 : 220, easing: 'cubic-bezier(.22, .85, .32, 1)' });

  setTimeout(() => {
    if (document.hidden || motion.reduced) return;
    const rect = toEl.getBoundingClientRect();
    vfx.shockwave(
      rect.left + rect.width / 2,
      rect.top + rect.height / 2,
      isCapture ? '#ff9a93' : '#fff3c4',
      { from: 6, to: rect.width * (isCapture ? 1.15 : 0.78), width: isCapture ? 4 : 3 }
    );
  }, isCapture ? 230 : 165);
}

function renderSide(g) {
  const dock = $('#control');
  const urgent = g.phase === 'play' && g.myTurn && g.mustCapture;
  dock.classList.toggle('mine', g.myTurn && !urgent);
  dock.classList.toggle('urgent', urgent);
  $('#turn-disc').className = `mini-disc ${g.turn}`;

  const statusEl = $('#status');
  statusEl.classList.toggle('quiet', g.phase === 'play' && !g.myTurn);

  if (g.phase === 'play') {
    $('#turn-line').textContent = urgent ? t('turn.capture') : g.myTurn ? t('turn.yours') : t('turn.other', { name: sh.nameOf(g.current, false) });
    if (g.myTurn) {
      statusEl.textContent = g.chain ? t('status.chain')
        : g.mustCapture ? (g.intl ? t('status.maxCapture') : t('status.capture'))
          : G.sel ? t('status.dest') : t('status.pick');
      $('#explain').textContent = g.mustCapture ? t('explain.capture') : G.sel ? t('explain.dest') : t('explain.pick');
    } else {
      statusEl.textContent = t('status.wait', { name: sh.nameOf(g.current, false) });
      $('#explain').textContent = t('explain.wait');
    }
  } else {
    $('#turn-line').textContent = t('side.firstTo', { n: g.settings.target });
    statusEl.textContent = g.phase === 'gameOver' ? t('status.gameOver') : t('status.roundOver');
    $('#explain').textContent = '';
  }

  const resign = $('#btn-resign');
  resign.classList.toggle('hidden', g.phase !== 'play');
  if (!resign.dataset.init) { resign.dataset.init = '1'; resign.textContent = t('btn.resign'); }

  const next = $('#btn-next');
  const canNext = sh.isHost() && g.phase !== 'play';
  next.classList.toggle('hidden', !canNext);
  next.textContent = g.phase === 'gameOver' ? t('btn.newMatch') : t('btn.nextRound');

  $('#target-pill').textContent = t('side.firstTo', { n: g.settings.target });
  $('#players').innerHTML = g.players.map(p => {
    const m = sh.member(p.id);
    const active = g.phase === 'play' && g.current === p.id;
    const isMe = p.id === me();
    return `<li class="${isMe ? 'me' : ''}${active ? ' active' : ''}" data-id="${p.id}">
      <span class="st-dot ${p.side}" aria-hidden="true"></span>
      ${avatarHtml(m, 'sm')}
      <div class="st-main">
        <div class="st-name">${esc(sh.nameOf(p.id))}</div>
        <div class="st-sub">${esc(t('side.pieces', { n: p.pieces, kings: p.kings }))}</div>
      </div>
      <div class="st-score"><b>${p.score}</b><small>${esc(t('side.wins', { n: p.score }))}</small></div>
    </li>`;
  }).join('');

  const meter = $('#draw-meter');
  const fullKingMoves = Math.floor(g.kingPlies / 2);
  meter.classList.toggle('hidden', fullKingMoves < 5 || g.phase !== 'play');
  if (fullKingMoves >= 5) meter.textContent = t('draw.meter', { n: fullKingMoves });
}

function logText(ev) {
  switch (ev.type) {
    case 'roundStart': return t('ev.roundStart', { round: ev.round, white: esc(sh.nameOf(ev.white)), black: esc(sh.nameOf(ev.black)) });
    case 'move': return t('ev.move', { name: esc(sh.nameOf(ev.player)) });
    case 'capture': return t('ev.capture', { name: esc(sh.nameOf(ev.player)) });
    case 'king': return t('ev.king', { name: esc(sh.nameOf(ev.player)) });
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
    if (ev.type === 'move') {
      sfx.step(true);
      animatePieceMove(ev.from, ev.to, false);
    } else if (ev.type === 'capture') {
      sfx.capture();
      animatePieceMove(ev.from, ev.to, true);
      const target = sqEl(ev.jumped[0], ev.jumped[1]);
      if (target) {
        const r = target.getBoundingClientRect();
        vfx.burst(r.left + r.width / 2, r.top + r.height / 2, ['#e5322d', '#f5b800', '#ffffff'], { n: 22, speed: 5.5 });
        bubble(target, t('bubble.capture'), 'bad');
      }
    } else if (ev.type === 'king') {
      sfx.home();
      const el = sqEl(ev.at[0], ev.at[1]);
      if (el) {
        const r = el.getBoundingClientRect();
        vfx.shockwave(r.left + r.width / 2, r.top + r.height / 2, '#f5b800', { from: 8, to: r.width * 1.5, width: 5 });
        bubble(el, t('bubble.king'), 'good');
      }
    } else if (ev.type === 'roundOver') {
      if (ev.winner === me()) { sfx.win(); vfx.confetti(2800); }
      else if (ev.winner) sfx.lose();
    }
  }
}

function maybeShowIntro(g) {
  if (G.introShown || store.get(INTRO_KEY) || g.phase !== 'play') return;
  G.introShown = true;
  store.set(INTRO_KEY, 1);
  const sideLabel = t(g.mySide === 'w' ? 'side.white' : 'side.black');
  $('#intro-you').innerHTML = `<span class="mini-disc sm ${g.mySide}"></span><span>${esc(t('intro.you', { side: sideLabel }))}</span>`;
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
  bar.classList.toggle('low', left < 8000);
  if (left > 0 && !sh.paused) G.timerRaf = requestAnimationFrame(tickTimer);
}

function sendMove(m) {
  G.sel = null;
  sh.act('move', { fromR: m.from[0], fromC: m.from[1], toR: m.to[0], toC: m.to[1] });
}

function onSquareClick(e) {
  const sq = e.target.closest('.sq');
  const g = game();
  if (!sq || !g || !g.myTurn || g.phase !== 'play') return;
  const r = Number(sq.dataset.r);
  const c = Number(sq.dataset.c);

  // 1) Tapped a destination for the selected piece
  if (G.sel) {
    const [sr, sc] = G.sel;
    const hit = g.legal.find(m => m.from[0] === sr && m.from[1] === sc && m.to[0] === r && m.to[1] === c);
    if (hit) {
      sendMove(hit);
      return;
    }
  }

  // 2) Tapped directly on a red-ringed victim piece to jump it (kid-friendly!)
  if (g.mustCapture) {
    const fromSel = G.sel
      ? g.legal.filter(m => m.from[0] === G.sel[0] && m.from[1] === G.sel[1] && m.jumped && m.jumped[0] === r && m.jumped[1] === c)
      : [];
    if (fromSel.length === 1) {
      sendMove(fromSel[0]);
      return;
    }
    const allJumps = g.legal.filter(m => m.jumped && m.jumped[0] === r && m.jumped[1] === c);
    if (allJumps.length === 1) {
      sendMove(allJumps[0]);
      return;
    }
    if (allJumps.length > 1) {
      const origins = new Set(allJumps.map(m => `${m.from[0]},${m.from[1]}`));
      if (origins.size === 1) {
        G.sel = [...allJumps[0].from];
        sfx.pick();
        renderBoard(g);
        renderSide(g);
        return;
      }
    }
  }

  // 3) Tapped one of my movable pieces — smart 1-tap auto-move if only 1 destination!
  const movesFrom = g.legal.filter(m => m.from[0] === r && m.from[1] === c);
  if (movesFrom.length === 1) {
    sendMove(movesFrom[0]);
    return;
  }
  if (movesFrom.length > 1) {
    G.sel = [r, c];
    sfx.pick();
    renderBoard(g);
    renderSide(g);
    return;
  }

  // 4) Tapped one of my pieces that can't move because a jump is required
  if (g.board[r][c] && g.board[r][c].toLowerCase() === g.mySide && g.mustCapture) {
    sfx.error();
    sh.toast(t(g.intl ? 'err.mustMaxCapture' : 'err.mustCapture'), 'error', 2400);
  } else if (!g.chain) {
    G.sel = null;
    renderBoard(g);
    renderSide(g);
  }
}

sh = createShell({
  game: 'checkers',
  title: 'title.page',
  hasEffects: true,
  settings: SETTINGS_UI,
  anchorFor: id => $(`#players li[data-id="${id}"] .avatar`),
  onState(s) {
    const g = s.game;
    if (sh.session !== G.room) {
      G.room = sh.session;
      G.gameId = null;
      G.lastSeq = 0;
      G.logEvents = [];
      G.sel = null;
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
      if (!boot) { G.logEvents = []; sh.clearLog(); }
    }
    sh.setRound(t('side.firstTo', { n: g.settings.target }));
    renderBoard(g);
    renderSide(g);
    tickTimer();
    processEvents(g, boot || document.hidden);
    maybeShowResults(g);
    if (!boot) maybeShowIntro(g);
    if (g.myTurn && !G.prevTurn && !boot) { sfx.turn(); vibrate(35); }
    G.prevTurn = g.myTurn;
    document.title = g.myTurn && document.hidden ? t('title.turn') : t('title.page');
  },
  onRelabel() {
    $('#btn-resign').textContent = t('btn.resign');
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
    if (G.sel && !game()?.chain) { G.sel = null; renderBoard(game()); renderSide(game()); return true; }
    return false;
  },
});

$('#board').addEventListener('click', onSquareClick);
$('#btn-resign').addEventListener('click', e => {
  if (confirmTap(e.currentTarget, t('confirm.resign'))) sh.act('resign');
});
$('#btn-next').addEventListener('click', () => {
  const g = game();
  if (g) sh.act(g.phase === 'gameOver' ? 'start' : 'nextRound');
});
