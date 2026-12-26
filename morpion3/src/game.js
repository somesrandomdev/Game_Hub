'use strict';

// Pure 3 Pions (Three Men's Morris / Tapatan) rules engine. No I/O, no timers.
// Official rules:
// - 3x3 board of 9 intersections connected orthogonally (and diagonally through center by default).
// - Phase 1 (place): players alternate placing their 3 pawns on any empty intersection.
//   Forming a line of 3 wins immediately.
// - Phase 2 (move): once all 6 pawns are placed, players alternate sliding 1 pawn along a line
//   to an adjacent empty intersection.
// - Victory: 3 in a row (row, column, or diagonal when diagonals are enabled), or opponent trapped.
// - Draw: 3-fold repetition of board + turn, or 40 consecutive movement plies without a win.

const { GameError } = require('./messages');

const LINES_ORTHO = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
];
const LINES_DIAG = [...LINES_ORTHO, [0, 4, 8], [2, 4, 6]];

const ADJ_ORTHO = [
  [1, 3], [0, 2, 4], [1, 5],
  [0, 4, 6], [1, 3, 5, 7], [2, 4, 8],
  [3, 7], [4, 6, 8], [5, 7],
];
const ADJ_DIAG = [
  [1, 3, 4], [0, 2, 4], [1, 4, 5],
  [0, 4, 6], [0, 1, 2, 3, 5, 6, 7, 8], [2, 4, 8],
  [3, 4, 7], [4, 6, 8], [4, 5, 7],
];

const DEFAULT_SETTINGS = Object.freeze({
  target: 3,       // wins to take the match (1, 3, 5)
  diagonals: true, // official Tapatan / 3 Pions diagonals through center
  turnTimer: 0,    // seconds, 0 = off
});

const OPTIONS = {
  target: [1, 3, 5],
  turnTimer: [0, 15, 30, 60],
};

function sanitizeSettings(raw = {}, base = DEFAULT_SETTINGS) {
  const out = { ...DEFAULT_SETTINGS, ...base };
  if (!raw || typeof raw !== 'object') return out;
  for (const [k, def] of Object.entries(DEFAULT_SETTINGS)) {
    if (!(k in raw)) continue;
    if (typeof def === 'boolean') out[k] = Boolean(raw[k]);
    else if (OPTIONS[k].includes(Number(raw[k]))) out[k] = Number(raw[k]);
  }
  return out;
}

function findWinLine(board, mark, diagonals) {
  const lines = diagonals ? LINES_DIAG : LINES_ORTHO;
  for (const line of lines) {
    if (board[line[0]] === mark && board[line[1]] === mark && board[line[2]] === mark) return line;
  }
  return null;
}

class Morpion3Game {
  constructor(playerIds, settings = {}, { rng = Math.random, now = Date.now } = {}) {
    if (!Array.isArray(playerIds) || playerIds.length < 2) throw new GameError('needTwoPlayers');
    this.rng = rng;
    this.now = now;
    this.id = Math.floor(rng() * 1e9).toString(36) + now().toString(36);
    this.settings = sanitizeSettings(settings);
    this.players = [playerIds[0], playerIds[1]];
    this.scores = { [this.players[0]]: 0, [this.players[1]]: 0 };
    this.round = 0;
    this.events = [];
    this.seq = 0;
    this.winner = null;
    this.roundResult = null;
    this.startRound();
  }

  get adj() { return this.settings.diagonals ? ADJ_DIAG : ADJ_ORTHO; }
  get current() { return this.players[this.turn]; }

  emit(type, data = {}) {
    this.events.push({ seq: ++this.seq, type, ...data });
    if (this.events.length > 60) this.events.shift();
  }

  touch() { this.turnStartedAt = this.now(); }

  posKey() {
    return `${this.turn}:${this.board.map(x => (x === null ? '.' : x)).join('')}`;
  }

  startRound() {
    this.round++;
    this.phase = 'play';
    this.stage = 'place'; // 'place' | 'move'
    this.board = Array(9).fill(null); // null | 0 | 1 (index into this.players)
    this.placed = [0, 0];
    this.turn = (this.round - 1) % 2;
    this.movePlies = 0;
    this.winLine = null;
    this.lastMove = null;
    this.roundResult = null;
    this.history = new Map();
    this.touch();
    this.emit('roundStart', { round: this.round, first: this.current });
  }

  nextRound() {
    if (this.phase !== 'roundOver') throw new GameError('roundNotOver');
    if (this.players.length < 2) throw new GameError('needTwoPlayers');
    this.startRound();
  }

  legalActions(mark = this.turn) {
    if (this.phase !== 'play') return [];
    if (this.placed[mark] < 3) {
      const out = [];
      for (let i = 0; i < 9; i++) if (this.board[i] === null) out.push({ type: 'place', to: i });
      return out;
    }
    const out = [];
    for (let i = 0; i < 9; i++) {
      if (this.board[i] !== mark) continue;
      for (const nb of this.adj[i]) {
        if (this.board[nb] === null) out.push({ type: 'move', from: i, to: nb });
      }
    }
    return out;
  }

  assertTurn(pid) {
    if (this.phase !== 'play') throw new GameError('m3RoundOver');
    const idx = this.players.indexOf(pid);
    if (idx < 0) throw new GameError('notInGame');
    if (idx !== this.turn) throw new GameError('notYourTurn');
    return idx;
  }

  place(pid, to) {
    const idx = this.assertTurn(pid);
    if (this.placed[idx] >= 3) throw new GameError('notPlacing');
    to = Number(to);
    if (!Number.isInteger(to) || to < 0 || to > 8) throw new GameError('badNode');
    if (this.board[to] !== null) throw new GameError('spotTaken');

    this.board[to] = idx;
    this.placed[idx]++;
    this.lastMove = { type: 'place', to };
    if (this.placed[0] === 3 && this.placed[1] === 3) this.stage = 'move';
    this.emit('place', { player: pid, to });
    this.afterTurn(idx, pid);
  }

  move(pid, from, to) {
    const idx = this.assertTurn(pid);
    if (this.placed[idx] < 3) throw new GameError('notMoving');
    from = Number(from);
    to = Number(to);
    if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || from > 8 || to < 0 || to > 8) throw new GameError('badNode');
    if (this.board[from] !== idx) throw new GameError('notYourPiece');
    if (this.board[to] !== null) throw new GameError('spotTaken');
    if (!this.adj[from].includes(to)) throw new GameError('notAdjacent');

    this.board[from] = null;
    this.board[to] = idx;
    this.movePlies++;
    this.lastMove = { type: 'move', from, to };
    this.emit('move', { player: pid, from, to });
    this.afterTurn(idx, pid);
  }

  afterTurn(idx, pid) {
    const line = findWinLine(this.board, idx, this.settings.diagonals);
    if (line) {
      this.winLine = line;
      this.endRound(pid, 'line');
      return;
    }
    this.turn = 1 - idx;
    this.touch();

    if (!this.legalActions(this.turn).length) {
      this.endRound(pid, 'blocked');
      return;
    }

    if (this.stage === 'move') {
      const k = this.posKey();
      const seen = (this.history.get(k) || 0) + 1;
      this.history.set(k, seen);
      if (seen >= 3) { this.endRound(null, 'repetition'); return; }
      if (this.movePlies >= 40) { this.endRound(null, 'limit'); return; }
    }
  }

  endRound(winner, reason) {
    if (winner && winner in this.scores) this.scores[winner]++;
    const matchWinner = winner && this.scores[winner] >= this.settings.target ? winner : null;
    this.phase = matchWinner ? 'gameOver' : 'roundOver';
    this.winner = matchWinner;
    this.roundResult = { winner, reason, winLine: this.winLine, scores: { ...this.scores }, gameOver: Boolean(matchWinner) };
    this.emit('roundOver', { winner, reason, gameOver: Boolean(matchWinner) });
  }

  removePlayer(pid) {
    if (!this.players.includes(pid)) return;
    const other = this.players.find(id => id !== pid) || null;
    this.players = this.players.filter(id => id !== pid);
    this.emit('leave', { player: pid });
    if (this.phase !== 'gameOver') {
      this.phase = 'gameOver';
      this.winner = other;
      this.roundResult = { winner: other, reason: 'leave', winLine: null, scores: { ...this.scores }, gameOver: true };
    }
  }

  addPlayer() { throw new GameError('m3WaitRound'); }

  view(pid) {
    const myIdx = this.players.indexOf(pid);
    const myTurn = this.phase === 'play' && this.current === pid;
    return {
      id: this.id,
      phase: this.phase,
      stage: this.stage,
      round: this.round,
      board: this.board.map(x => (x === null ? null : this.players[x])),
      placed: { [this.players[0]]: this.placed[0], ...(this.players[1] ? { [this.players[1]]: this.placed[1] } : {}) },
      current: this.phase === 'play' ? this.current : null,
      myTurn,
      myIdx,
      legal: myTurn ? this.legalActions(this.turn) : [],
      winLine: this.winLine,
      lastMove: this.lastMove,
      diagonals: this.settings.diagonals,
      players: this.players.map((id, i) => ({ id, score: this.scores[id] || 0, left: Math.max(0, 3 - this.placed[i]) })),
      settings: this.settings,
      turnStartedAt: this.turnStartedAt,
      roundResult: this.roundResult,
      winner: this.winner,
      events: this.events,
    };
  }
}

module.exports = { Morpion3Game, GameError, DEFAULT_SETTINGS, OPTIONS, sanitizeSettings, findWinLine, ADJ_DIAG, ADJ_ORTHO };
