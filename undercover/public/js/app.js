// Undercover Night client — kid-simple Ludo-style dock + speech-bubble table + Among Us vote reveal.

import { sfx } from '/shared/sound.js';
import { vibrate, bubble } from '/shared/fx.js';
import * as vfx from '/shared/vfx.js';
import { $, esc, avatarHtml } from '/shared/util.js';
import { t, getLang } from './i18n.js';
import { createShell } from '/shared/shell.js';

const INTRO_KEY = 'gn.undercover.intro';
const REVEAL_MS = 6000;

const EYE_OPEN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.8-7 10-7 10 7 10 7-3.8 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
const EYE_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.94 10.94 0 0 1 12 19c-6.2 0-10-7-10-7a18.5 18.5 0 0 1 5.06-5.94"/><path d="M9.9 4.24A10.94 10.94 0 0 1 12 5c6.2 0 10 7 10 7a18.5 18.5 0 0 1-2.16 3.19"/><line x1="2" y1="2" x2="22" y2="22"/></svg>';
const CHECK_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';

const SETTINGS_UI = [
  { key: 'undercovers', hint: true, type: 'select', options: [[0, () => t('opt.auto')], [1, () => '1'], [2, () => '2'], [3, () => '3']] },
  { key: 'mrWhite', hint: true, type: 'select', options: [[-1, () => t('opt.auto')], [0, () => t('opt.none')], [1, () => '1'], [2, () => '2']] },
  { key: 'target', hint: true, type: 'select', options: [[0, () => t('opt.oneRound')], ...[6, 10, 15, 20].map(n => [n, () => t('opt.points', { n })])] },
  { key: 'turnTimer', hint: true, type: 'select', options: [[0, () => t('opt.off')], ...[30, 45, 60].map(n => [n, () => t('opt.seconds', { n })])] },
];

const G = {
  room: null,
  gameId: null,
  lastSeq: 0,
  logEvents: [],
  wordHidden: false,
  resultsKey: null,
  timerRaf: 0,
  revealTimeout: 0,
  skippedRevealSig: '',
  prevMine: false,
  seenClues: new Set(),
};

let sh;
const game = () => sh.state?.game;
const me = () => sh.me();
const now = () => Date.now() + sh.skew;
const localizedWord = w => (w ? (w[getLang()] || w.en) : '');
const clueText = c => (c?.i18n ? (c.i18n[getLang()] || c.text) : (c?.text || ''));

function revealSig(g) {
  return g?.lastVotes ? `${g.id}:${g.round}:${g.lastVotes.id}` : '';
}

function isRevealing(g) {
  if (!g || !g.lastVotes || !g.revealUntil) return false;
  if (G.skippedRevealSig === revealSig(g)) return false;
  return now() < g.revealUntil;
}

function votersByTarget(votesMap) {
  const byTarget = {};
  for (const [voter, target] of Object.entries(votesMap || {})) {
    if (!byTarget[target]) byTarget[target] = [];
    byTarget[target].push(voter);
  }
  return byTarget;
}

function voterChipsHtml(voters) {
  return voters.map((vid, i) => `
    <span class="voter-chip" style="--i:${i}">
      ${avatarHtml(sh.member(vid), 'sm')}
      <span>${esc(sh.nameOf(vid))}</span>
    </span>`).join('');
}

function maybeShowIntro() {
  try {
    if (localStorage.getItem(INTRO_KEY)) return;
    localStorage.setItem(INTRO_KEY, '1');
  } catch {}
  sh.openModal('intro');
}

function renderSecret(g) {
  const card = $('#secret-card');
  const flipped = g.inGame && G.wordHidden;
  card.disabled = !g.inGame;
  card.classList.toggle('hidden-word', flipped);
  card.classList.toggle('mr-white', g.inGame && g.isMrWhite);
  card.setAttribute('aria-pressed', String(flipped));

  $('#sc-label').textContent = t('secret.label');
  $('#sc-eye').innerHTML = !g.inGame ? '' : EYE_OFF;

  const backLabel = $('#sc-back-label');
  const backEye = $('#sc-back-eye');
  const backWord = $('#sc-back-word');
  const backSub = $('#sc-back-sub');
  if (backLabel) backLabel.textContent = t('secret.label');
  if (backEye) backEye.innerHTML = EYE_OPEN;
  if (backWord) backWord.textContent = t('secret.hidden');
  if (backSub) backSub.textContent = t('secret.tapShow');

  if (!g.inGame) {
    $('#sc-word').textContent = '—';
    $('#sc-sub').textContent = t('secret.spectator');
    return;
  }
  if (g.isMrWhite) {
    $('#sc-word').textContent = t('secret.whiteTitle');
    $('#sc-sub').textContent = t('secret.whiteSub');
    return;
  }
  $('#sc-word').textContent = localizedWord(g.myWord);
  $('#sc-sub').textContent = '';
}

function renderControl(g) {
  const revealing = isRevealing(g);
  const mine = !revealing && (g.canClue || (g.canVote && !g.myVote) || g.canWhiteGuess);
  const whiteTension = !revealing && g.stage === 'whiteGuess';
  const urgent = whiteTension || (revealing && g.lastVotes?.outcome === 'eliminated');
  $('#control').classList.toggle('my-turn', (mine || revealing) && !urgent);
  $('#control').classList.toggle('urgent', urgent);
  $('#control').classList.toggle('white-tension', whiteTension);

  let turnLabel = '';
  let status = '';
  let explain = '';
  let quiet = false;

  if (revealing) {
    const lv = g.lastVotes;
    if (lv.outcome === 'eliminated') {
      turnLabel = t('turn.reveal');
      status = t('status.revealOut', { name: sh.nameOf(lv.eliminated, false) });
      explain = t('explain.revealRole', { role: t(`role.${lv.role}`), n: lv.votesCount });
    } else if (lv.outcome === 'runoff') {
      turnLabel = t('turn.runoff');
      status = t('status.revealRunoff');
      const names = (lv.tied || []).map(id => sh.nameOf(id, false)).join(' & ');
      explain = t('explain.revealTie', { names, n: lv.votesCount });
    } else {
      turnLabel = t('turn.runoff');
      status = t('status.revealSkip');
      explain = t('explain.revealSkip');
    }
  } else if (g.phase !== 'play') {
    turnLabel = t('turn.over');
    status = g.phase === 'gameOver' ? t('status.gameOver') : t('status.roundOver');
  } else if (g.stage === 'describe') {
    if (g.canClue) {
      turnLabel = t('turn.you');
      status = t('status.yourClue');
      explain = t('explain.clue');
    } else {
      status = t('status.waitClue', { name: sh.nameOf(g.currentSpeaker, false) });
      quiet = true;
    }
  } else if (g.stage === 'vote') {
    turnLabel = g.runoff ? t('turn.runoff') : t('turn.vote');
    if (!g.alive) {
      status = t('status.eliminatedWait');
      quiet = true;
    } else if (g.myVote) {
      status = t('status.voted');
      quiet = true;
    } else {
      status = g.runoff ? t('status.runoff') : t('status.vote');
      explain = t('explain.vote');
    }
  } else if (g.stage === 'whiteGuess') {
    turnLabel = t('turn.white');
    if (g.canWhiteGuess) {
      status = t('status.whiteYourGuess');
      explain = t('explain.white');
    } else {
      status = t('status.whiteWait', { name: sh.nameOf(g.whiteCandidate, false) });
      quiet = true;
    }
  }

  $('#turn-label').textContent = turnLabel;
  const statusEl = $('#status');
  statusEl.textContent = status;
  statusEl.classList.toggle('quiet', quiet);
  $('#explain').textContent = explain;

  const vp = $('#vote-progress');
  const showVp = !revealing && g.phase === 'play' && g.stage === 'vote';
  vp.classList.toggle('hidden', !showVp);
  if (showVp) vp.textContent = `${g.votedCount}/${g.aliveCount}`;

  $('#clue-form').classList.toggle('hidden', revealing || !g.canClue);
  $('#guess-form').classList.toggle('hidden', revealing || !g.canWhiteGuess);
  $('#btn-continue').classList.toggle('hidden', !revealing);

  const next = $('#btn-next');
  const canNext = !revealing && sh.isHost() && g.phase !== 'play';
  next.classList.toggle('hidden', !canNext);
  next.textContent = g.phase === 'gameOver' ? t('btn.newMatch') : t('btn.nextRound');
}

function renderSuspects(g) {
  const revealing = isRevealing(g);
  const lv = revealing ? g.lastVotes : null;
  const byTarget = lv ? votersByTarget(lv.votes) : null;
  const tiedSet = lv?.tied ? new Set(lv.tied) : null;
  const runoffSet = g.runoff ? new Set(g.runoff) : null;

  $('#suspects').innerHTML = g.players.map(p => {
    const m = sh.member(p.id);
    const speaking = !revealing && g.phase === 'play' && g.stage === 'describe' && g.currentSpeaker === p.id;
    const votable = !revealing && g.canVote && !p.eliminated && p.id !== me() && (!runoffSet || runoffSet.has(p.id));
    const picked = g.myVote === p.id;
    const votedDot = !revealing && g.stage === 'vote' && !p.eliminated && p.voted
      ? `<span class="voted-dot" aria-hidden="true">${CHECK_ICON}</span>`
      : '';

    const justEliminated = Boolean(lv && lv.eliminated === p.id);
    const isTied = Boolean(tiedSet && tiedSet.has(p.id));
    const dimmed = p.eliminated && !justEliminated;

    const latest = p.clues.length ? p.clues[p.clues.length - 1] : null;
    const older = p.clues.length > 1 ? p.clues.slice(0, -1) : [];

    let speechHtml;
    if (speaking) {
      speechHtml = `<div class="speech thinking"><span class="dots" aria-hidden="true"><i></i><i></i><i></i></span></div>`;
    } else if (latest) {
      const stale = !revealing && g.stage === 'describe' && latest.cycle < g.cycle;
      const clueKey = `${g.id}:${g.round}:${p.id}:${latest.cycle}:${p.clues.length}`;
      const isNew = !G.seenClues.has(clueKey);
      if (isNew) G.seenClues.add(clueKey);
      speechHtml = `<div class="speech${stale ? ' muted-clue' : ''}${isNew ? ' clue-pop' : ''}">« ${esc(clueText(latest))} »</div>`;
    } else {
      speechHtml = `<div class="speech empty">…</div>`;
    }

    const olderHtml = older.length
      ? `<div class="s-older">${older.map(c => esc(clueText(c))).join(' · ')}</div>`
      : '';

    // Among Us-style voter avatars right under each voted suspect during Vote Reveal!
    const voters = byTarget?.[p.id] || [];
    const votersHtml = revealing && voters.length
      ? `<div class="voters-box">
          <span class="voters-count">${esc(t('vote.count', { n: voters.length }))}</span>
          <div class="voters-list">${voterChipsHtml(voters)}</div>
        </div>`
      : '';

    const voteBtn = votable
      ? `<button class="vote-cta" type="button" data-vote="${p.id}">${picked ? CHECK_ICON : ''}<span>${esc(picked ? t('vote.picked') : t('vote.btn'))}</span></button>`
      : '';

    const roleBadge = p.role
      ? `<span class="role-badge role-${p.role}">${esc(t(`role.${p.role}`))}</span>`
      : '';

    const cardAttr = votable ? ` data-vote="${p.id}"` : '';

    return `<div class="suspect${speaking ? ' speaking' : ''}${dimmed ? ' eliminated' : ''}${justEliminated ? ' reveal-out' : ''}${isTied ? ' reveal-tied' : ''}${votable ? ' votable' : ''}${picked ? ' my-vote' : ''}" data-id="${p.id}"${cardAttr}>
      <div class="s-avatar">${avatarHtml(m, 'lg')}${votedDot}</div>
      <span class="s-name">${esc(sh.nameOf(p.id))}</span>
      ${speechHtml}
      ${olderHtml}
      ${votersHtml}
      ${voteBtn}
      ${roleBadge}
    </div>`;
  }).join('');
}

function renderStandings(g) {
  const panel = $('#standings-panel');
  const target = g.settings.target || 0;
  panel.classList.toggle('hidden', target <= 0);
  if (target <= 0) return;
  $('#target-pill').textContent = t('side.target', { n: target });
  const sorted = [...g.players].sort((a, b) => b.score - a.score);
  $('#standings').innerHTML = sorted.map((p, i) => {
    const pct = Math.min(100, Math.round((p.score / target) * 100));
    return `<li class="${p.id === me() ? 'me' : ''}">
      <span class="rank">${i + 1}</span>
      ${avatarHtml(sh.member(p.id), 'sm')}
      <div class="st-main">
        <span class="st-name">${esc(sh.nameOf(p.id))}</span>
        <div class="bar"><i style="width:${pct}%"></i></div>
      </div>
      <span class="st-score">${esc(t('side.pts', { n: p.score }))}</span>
    </li>`;
  }).join('');
}

function renderVoteHistoryHtml(history) {
  if (!history || !history.length) return '';
  const blocks = history.map((v, idx) => {
    const byTarget = votersByTarget(v.votes);
    const ordered = Object.entries(byTarget).sort((a, b) => b[1].length - a[1].length);
    const outcomeText = v.outcome === 'eliminated'
      ? `${sh.nameOf(v.eliminated, false)} (${t(`role.${v.role}`)})`
      : t('res.tieShort');
    const rows = ordered.map(([targetId, voters]) => `
      <div class="rv-row">
        <div class="voters-list">${voterChipsHtml(voters)}</div>
        <span class="rv-arrow">→</span>
        <span class="rv-target">${avatarHtml(sh.member(targetId), 'sm')}<span>${esc(sh.nameOf(targetId))} (${voters.length})</span></span>
      </div>`).join('');
    return `<div class="rv-round" style="--ri:${idx}">
      <div class="rv-head"><span>${esc(t('res.cycle', { n: idx + 1 }))}</span><small>${esc(outcomeText)}</small></div>
      ${rows}
    </div>`;
  }).join('');
  return `<div class="results-votes"><p class="rv-title">${esc(t('res.votesTitle'))}</p>${blocks}</div>`;
}

function logText(ev) {
  switch (ev.type) {
    case 'roundStart': return t('ev.roundStart', { round: ev.round, undercovers: ev.undercovers, mrWhite: ev.mrWhite });
    case 'clue': return t('ev.clue', { name: esc(sh.nameOf(ev.player)), text: esc(clueText(ev)) });
    case 'voteOpen': return t('ev.voteOpen');
    case 'tie': return t('ev.tie');
    case 'eliminated': return t('ev.eliminated', { name: esc(sh.nameOf(ev.player)), role: esc(t(`role.${ev.role}`)) });
    case 'whiteGuess': return t('ev.whiteGuess', { name: esc(sh.nameOf(ev.player)), guess: esc(ev.guess || '—') });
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
    if (ev.type === 'clue') {
      sfx.chat();
      const seat = $(`#suspects .suspect[data-id="${ev.player}"]`);
      if (seat) bubble(seat, `« ${clueText(ev)} »`);
    } else if (ev.type === 'voteOpen') {
      sfx.gavel();
    } else if (ev.type === 'eliminated') {
      sfx.caught();
      vibrate(60);
      const seat = $(`#suspects .suspect[data-id="${ev.player}"]`);
      if (ev.role === 'mrWhite') {
        vfx.shout(t('bubble.white'), { color: '#ef4444' });
      } else if (seat) {
        bubble(seat, t('bubble.out', { name: sh.nameOf(ev.player, false), role: t(`role.${ev.role}`) }), ev.role === 'civilian' ? '' : 'bad');
      }
    } else if (ev.type === 'roundOver') {
      const won = g.roundResult?.winners?.includes(me());
      if (won) { sfx.win(); vfx.confetti(3000); }
      else sfx.lose();
    }
  }
}

function maybeShowResults(g) {
  if (g.phase === 'play' || !g.roundResult) {
    G.resultsKey = null;
    sh.closeModal('results');
    return;
  }
  // Let the player see the final Vote Reveal on the table BEFORE opening the Results modal!
  if (isRevealing(g)) {
    sh.closeModal('results');
    return;
  }
  const key = `${g.id}:${g.round}:${g.phase}`;
  if (G.resultsKey === key) return;
  G.resultsKey = key;
  const r = g.roundResult;
  const title = t(`res.side.${r.winningSide}`);
  const sub = t(`res.reason.${r.reason}`);
  const rows = [...g.players].sort((a, b) => b.score - a.score).map((p, idx) => {
    const role = r.roles[p.id];
    const pts = r.awarded[p.id] ? `+${r.awarded[p.id]}` : '';
    return `<tr class="${r.winners.includes(p.id) ? 'winner' : ''}${p.id === me() ? ' me' : ''}">
      <td class="who">${avatarHtml(sh.member(p.id), 'sm')}<span>${esc(sh.nameOf(p.id))}</span><span class="tag role-${role}" style="--ri:${idx}">${esc(t(`role.${role}`))}</span></td>
      <td class="num">${pts ? `<span class="tag ok">${pts}</span> ` : ''}${esc(t('side.pts', { n: p.score }))}</td>
    </tr>`;
  }).join('');
  $('#results-body').innerHTML = `
    <h2 class="results-title">${esc(title)}</h2>
    <p class="results-sub">${esc(sub)}</p>
    <div class="words-reveal">
      <div class="word-box"><small>${esc(t('res.wordCiv'))}</small><strong>${esc(localizedWord(r.words.civilian))}</strong></div>
      <div class="word-box"><small>${esc(t('res.wordUc'))}</small><strong>${esc(localizedWord(r.words.undercover))}</strong></div>
    </div>
    ${renderVoteHistoryHtml(r.voteHistory || g.voteHistory)}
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

function scheduleRevealEnd(g) {
  clearTimeout(G.revealTimeout);
  if (!isRevealing(g)) return;
  const wait = Math.max(40, g.revealUntil - now() + 40);
  G.revealTimeout = setTimeout(() => {
    const cur = game();
    if (!cur) return;
    renderControl(cur);
    renderSuspects(cur);
    tickTimer();
    maybeShowResults(cur);
  }, wait);
}

function tickTimer() {
  cancelAnimationFrame(G.timerRaf);
  const g = game();
  const bar = $('#timer');
  if (!g) { bar.classList.add('hidden'); return; }

  if (isRevealing(g)) {
    bar.classList.remove('hidden');
    bar.classList.add('revealing');
    const left = Math.max(0, g.revealUntil - now());
    const frac = Math.min(1, left / REVEAL_MS);
    bar.firstElementChild.style.transform = `scaleX(${frac.toFixed(4)})`;
    bar.classList.remove('low');
    if (left > 0 && !sh.paused) G.timerRaf = requestAnimationFrame(tickTimer);
    return;
  }
  bar.classList.remove('revealing');

  if (g.phase !== 'play' || !g.settings.turnTimer) {
    bar.classList.add('hidden');
    return;
  }
  bar.classList.remove('hidden');
  const total = g.settings.turnTimer * 1000;
  const left = Math.max(0, g.turnStartedAt + total - now());
  bar.firstElementChild.style.transform = `scaleX(${(left / total).toFixed(4)})`;
  bar.classList.toggle('low', left < 10000);
  if (left > 0 && !sh.paused) G.timerRaf = requestAnimationFrame(tickTimer);
}

sh = createShell({
  game: 'undercover',
  title: 'title.page',
  hasEffects: true,
  settings: SETTINGS_UI,
  anchorFor: id => $(`#suspects .suspect[data-id="${id}"] .avatar`),
  onState(s) {
    const g = s.game;
    if (sh.session !== G.room) {
      G.room = sh.session;
      G.gameId = null;
      G.lastSeq = 0;
      G.logEvents = [];
      G.wordHidden = false;
      G.skippedRevealSig = '';
      G.seenClues.clear();
      sh.clearLog();
    }
    if (!g) {
      cancelAnimationFrame(G.timerRaf);
      clearTimeout(G.revealTimeout);
      G.gameId = null;
      sh.closeModal('results');
      sh.closeModal('intro');
      return;
    }
    const boot = sh.app.booting;
    if (G.gameId !== g.id) {
      G.gameId = g.id;
      G.lastSeq = 0;
      G.wordHidden = false;
      G.skippedRevealSig = '';
      G.seenClues.clear();
      if (!boot) { G.logEvents = []; sh.clearLog(); }
      maybeShowIntro();
    }
    if (boot) {
      for (const p of g.players) {
        if (p.clues.length) {
          const latest = p.clues[p.clues.length - 1];
          G.seenClues.add(`${g.id}:${g.round}:${p.id}:${latest.cycle}:${p.clues.length}`);
        }
      }
    }
    sh.setRound(t('side.target', { n: g.settings.target }));
    renderSecret(g);
    renderControl(g);
    renderSuspects(g);
    renderStandings(g);
    tickTimer();
    scheduleRevealEnd(g);
    processEvents(g, boot || document.hidden);
    maybeShowResults(g);
    const mine = !isRevealing(g) && (g.canClue || (g.canVote && !g.myVote) || g.canWhiteGuess);
    if (mine && !G.prevMine && !boot) { sfx.turn(); vibrate(40); }
    G.prevMine = mine;
    document.title = mine && document.hidden ? t('title.turn') : t('title.page');
  },
  onRelabel() {
    const g = game();
    if (!g) return;
    renderSecret(g);
    renderControl(g);
    renderSuspects(g);
    renderStandings(g);
    if (g.phase !== 'play' && !isRevealing(g)) {
      G.resultsKey = null;
      maybeShowResults(g);
    }
    sh.clearLog();
    for (const ev of G.logEvents) {
      const line = logText(ev);
      if (line) sh.logLine(line, { dot: ev.player ? sh.colorOf(ev.player) : '' });
    }
  },
});

$('#secret-card').addEventListener('click', () => {
  const g = game();
  if (!g || !g.inGame) return;
  G.wordHidden = !G.wordHidden;
  sfx.card();
  renderSecret(g);
});

$('#clue-form').addEventListener('submit', async e => {
  e.preventDefault();
  const input = $('#clue-input');
  const text = input.value.trim();
  if (!text) return;
  if (await sh.act('clue', { text })) input.value = '';
});

$('#guess-form').addEventListener('submit', async e => {
  e.preventDefault();
  const input = $('#guess-input');
  const guess = input.value.trim();
  if (!guess) return;
  if (await sh.act('guess', { guess })) input.value = '';
});

$('#suspects').addEventListener('click', e => {
  const target = e.target.closest('[data-vote]');
  if (!target) return;
  sh.act('vote', { target: target.dataset.vote });
});

$('#btn-continue').addEventListener('click', () => {
  const g = game();
  if (!g) return;
  G.skippedRevealSig = revealSig(g);
  clearTimeout(G.revealTimeout);
  renderControl(g);
  renderSuspects(g);
  tickTimer();
  maybeShowResults(g);
  if (g.phase === 'play') sh.act('skipReveal');
});

$('#btn-next').addEventListener('click', () => {
  const g = game();
  if (g) sh.act(g.phase === 'gameOver' ? 'start' : 'nextRound');
});
