'use strict';

// Pure Draughts / Checkers rules engine (no I/O, no timers).
// Variant 0 (default): Official FMJD International Draughts (10x10, 20 men, backward captures,
//   flying kings, Turkish strike, mandatory maximum-piece capture, crown only at end of turn,
//   25-move king-only draw rule, 3-fold repetition draw).
// Variant 1: Official English/American Checkers (8x8, 12 men, forward-only men, 1-step kings,
//   mandatory capture, immediate crowning ends turn).

const { GameError } = require('./messages');

const DIRS = [[-1, -1], [-1, 1], [1, -1], [1, 1]];

const DEFAULT_SETTINGS = Object.freeze({
  variant: 0,      // 0 = International 10x10 (FMJD), 1 = Classic 8x8
  target: 1,       // wins needed to win the match (1, 2, 3)
  turnTimer: 0,    // seconds, 0 = off
});

const OPTIONS = {
  variant: [0, 1],
  target: [1, 2, 3],
  turnTimer: [0, 30, 60, 120],
};

function sanitizeSettings(raw = {}, base = DEFAULT_SETTINGS) {
  const out = { ...DEFAULT_SETTINGS, ...base };
  if (!raw || typeof raw !== 'object') return out;
  for (const key of Object.keys(DEFAULT_SETTINGS)) {
    if (!(key in raw)) continue;
    const v = Number(raw[key]);
    if (OPTIONS[key].includes(v)) out[key] = v;
  }
  return out;
}

const sideOf = p => (p ? p.toLowerCase() : null);
const isKing = p => p === 'W' || p === 'B';
const oppOf = side => (side === 'w' ? 'b' : 'w');
const inBounds = (r, c, n) => r >= 0 && r < n && c >= 0 && c < n;
const keyOf = (r, c) => `${r},${c}`;
const cloneBoard = b => b.map(row => row.slice());

// Find all complete maximal-length capture sequences starting from (r, c) for piece `piece`.
// Implements FMJD Turkish strike (jumped pieces remain on board as obstacles and cannot be
// jumped twice until the whole capture sequence finishes).
function captureSequences(board, r, c, piece, intl, already = new Set()) {
  const n = board.length;
  const side = sideOf(piece);
  const king = isKing(piece);
  const dirs = (!intl && !king) ? (side === 'w' ? [[-1, -1], [-1, 1]] : [[1, -1], [1, 1]]) : DIRS;
  const results = [];

  for (const [dr, dc] of dirs) {
    if (intl && king) {
      // Flying king: slide past empty squares to find first piece on ray
      let sr = r + dr;
      let sc = c + dc;
      while (inBounds(sr, sc, n) && board[sr][sc] === null) { sr += dr; sc += dc; }
      if (!inBounds(sr, sc, n)) continue;
      const target = board[sr][sc];
      const tk = keyOf(sr, sc);
      if (sideOf(target) !== oppOf(side) || already.has(tk)) continue;
      // Can land on any empty square beyond the captured piece
      let lr = sr + dr;
      let lc = sc + dc;
      while (inBounds(lr, lc, n) && board[lr][lc] === null) {
        const nextJumped = new Set(already);
        nextJumped.add(tk);
        const nb = cloneBoard(board);
        nb[r][c] = null;
        nb[lr][lc] = piece; // jumped piece stays on board until sequence ends (Turkish strike)
        const tails = captureSequences(nb, lr, lc, piece, intl, nextJumped);
        if (tails.length) {
          for (const tail of tails) {
            results.push({
              steps: [[lr, lc], ...tail.steps],
              jumped: [[sr, sc], ...tail.jumped],
            });
          }
        } else {
          results.push({ steps: [[lr, lc]], jumped: [[sr, sc]] });
        }
        lr += dr;
        lc += dc;
      }
    } else {
      // Short jump (men in both variants, kings in 8x8)
      const sr = r + dr;
      const sc = c + dc;
      const lr = r + dr * 2;
      const lc = c + dc * 2;
      if (!inBounds(lr, lc, n)) continue;
      const target = board[sr][sc];
      const tk = keyOf(sr, sc);
      if (sideOf(target) !== oppOf(side) || already.has(tk) || board[lr][lc] !== null) continue;

      const nextJumped = new Set(already);
      nextJumped.add(tk);
      const nb = cloneBoard(board);
      nb[r][c] = null;
      // In 8x8 English Checkers, crowning immediately ends the turn (no further jumps)
      const crownsNow = !intl && !king && ((side === 'w' && lr === 0) || (side === 'b' && lr === n - 1));
      nb[lr][lc] = crownsNow ? piece.toUpperCase() : piece;
      const tails = crownsNow ? [] : captureSequences(nb, lr, lc, piece, intl, nextJumped);
      if (tails.length) {
        for (const tail of tails) {
          results.push({
            steps: [[lr, lc], ...tail.steps],
            jumped: [[sr, sc], ...tail.jumped],
          });
        }
      } else {
        results.push({ steps: [[lr, lc]], jumped: [[sr, sc]] });
      }
    }
  }
  return results;
}

// Non-capturing moves from (r, c)
function quietMovesFrom(board, r, c, piece, intl) {
  const n = board.length;
  const side = sideOf(piece);
  const king = isKing(piece);
  const dirs = king ? DIRS : (side === 'w' ? [[-1, -1], [-1, 1]] : [[1, -1], [1, 1]]);
  const out = [];
  for (const [dr, dc] of dirs) {
    if (intl && king) {
      let nr = r + dr;
      let nc = c + dc;
      while (inBounds(nr, nc, n) && board[nr][nc] === null) {
        out.push({ from: [r, c], to: [nr, nc], jumped: null, chain: false });
        nr += dr;
        nc += dc;
      }
    } else {
      const nr = r + dr;
      const nc = c + dc;
      if (inBounds(nr, nc, n) && board[nr][nc] === null) {
        out.push({ from: [r, c], to: [nr, nc], jumped: null, chain: false });
      }
    }
  }
  return out;
}

class CheckersGame {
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

  get intl() { return this.settings.variant === 0; }
  get size() { return this.intl ? 10 : 8; }
  get current() { return this.sides[this.turn]; } // pid whose turn it is

  emit(type, data = {}) {
    this.events.push({ seq: ++this.seq, type, ...data });
    if (this.events.length > 80) this.events.shift();
  }

  touch() { this.turnStartedAt = this.now(); }

  positionHash() {
    return `${this.turn}:${this.board.map(row => row.map(c => c || '.').join('')).join('')}`;
  }

  startRound() {
    this.round++;
    this.phase = 'play';
    this.roundResult = null;
    // Alternate who plays White (first move) each round
    const first = (this.round - 1) % 2;
    this.sides = { w: this.players[first], b: this.players[1 - first] };
    this.sideOfPlayer = { [this.sides.w]: 'w', [this.sides.b]: 'b' };
    this.turn = 'w';
    const n = this.size;
    const rows = this.intl ? 4 : 3;
    this.board = Array.from({ length: n }, () => Array(n).fill(null));
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < n; c++) if ((r + c) % 2 === 1) this.board[r][c] = 'b';
    }
    for (let r = n - rows; r < n; r++) {
      for (let c = 0; c < n; c++) if ((r + c) % 2 === 1) this.board[r][c] = 'w';
    }
    this.chain = null;          // { r, c, jumped: [[r,c], ...] } while mid-multi-capture
    this.kingPlies = 0;         // half-moves with only kings moving and no captures (50 = 25-move draw)
    this.lastMove = null;
    this.history = new Map();
    const h = this.positionHash();
    this.history.set(h, 1);
    this.touch();
    this.emit('roundStart', { round: this.round, white: this.sides.w, black: this.sides.b });
  }

  nextRound() {
    if (this.phase !== 'roundOver') throw new GameError('roundNotOver');
    if (this.players.length < 2) throw new GameError('needTwoPlayers');
    this.startRound();
  }

  // All legal single-step actions for the current side.
  // If mid-chain, returns only the next jumps from `this.chain` that still achieve max captures.
  legalSteps() {
    if (this.phase !== 'play') return [];
    const n = this.size;
    const side = this.turn;

    if (this.chain) {
      const { r, c, jumped } = this.chain;
      const piece = this.board[r][c];
      const already = new Set(jumped.map(([jr, jc]) => keyOf(jr, jc)));
      const seqs = captureSequences(this.board, r, c, piece, this.intl, already);
      const bestLen = this.intl ? Math.max(0, ...seqs.map(s => s.jumped.length)) : 1;
      const seen = new Set();
      const out = [];
      for (const s of seqs) {
        if (this.intl && s.jumped.length < bestLen) continue;
        const [tr, tc] = s.steps[0];
        const [jr, jc] = s.jumped[0];
        const k = `${tr},${tc}|${jr},${jc}`;
        if (seen.has(k)) continue;
        seen.add(k);
        out.push({ from: [r, c], to: [tr, tc], jumped: [jr, jc], more: s.steps.length > 1, totalCaptures: s.jumped.length });
      }
      return out;
    }

    // Check all captures across the board
    let maxCap = 0;
    const allCaps = [];
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const p = this.board[r][c];
        if (sideOf(p) !== side) continue;
        const seqs = captureSequences(this.board, r, c, p, this.intl);
        for (const s of seqs) {
          if (s.jumped.length > maxCap) maxCap = s.jumped.length;
          allCaps.push({ from: [r, c], seq: s });
        }
      }
    }

    if (maxCap > 0) {
      const seen = new Set();
      const out = [];
      for (const { from, seq } of allCaps) {
        if (this.intl && seq.jumped.length < maxCap) continue;
        const [tr, tc] = seq.steps[0];
        const [jr, jc] = seq.jumped[0];
        const k = `${from[0]},${from[1]}>${tr},${tc}|${jr},${jc}`;
        if (seen.has(k)) continue;
        seen.add(k);
        out.push({ from, to: [tr, tc], jumped: [jr, jc], more: seq.steps.length > 1, totalCaptures: seq.jumped.length });
      }
      return out;
    }

    // No captures available: collect quiet moves
    const quiet = [];
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const p = this.board[r][c];
        if (sideOf(p) !== side) continue;
        quiet.push(...quietMovesFrom(this.board, r, c, p, this.intl));
      }
    }
    return quiet;
  }

  // Full turn sequences (useful for AI search)
  legalFullMoves() {
    if (this.phase !== 'play') return [];
    const n = this.size;
    const side = this.turn;
    let maxCap = 0;
    const caps = [];
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const p = this.board[r][c];
        if (sideOf(p) !== side) continue;
        for (const s of captureSequences(this.board, r, c, p, this.intl)) {
          if (s.jumped.length > maxCap) maxCap = s.jumped.length;
          caps.push({ from: [r, c], steps: s.steps, jumped: s.jumped });
        }
      }
    }
    if (maxCap > 0) {
      return this.intl ? caps.filter(m => m.jumped.length === maxCap) : caps;
    }
    const quiet = [];
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const p = this.board[r][c];
        if (sideOf(p) !== side) continue;
        for (const m of quietMovesFrom(this.board, r, c, p, this.intl)) {
          quiet.push({ from: m.from, steps: [m.to], jumped: [] });
        }
      }
    }
    return quiet;
  }

  counts() {
    const out = { w: 0, b: 0, W: 0, B: 0 };
    for (const row of this.board) {
      for (const c of row) if (c) { out[sideOf(c)]++; if (isKing(c)) out[c]++; }
    }
    return out;
  }

  move(pid, fromR, fromC, toR, toC) {
    if (this.phase !== 'play') throw new GameError('roundIsOver');
    if (!this.players.includes(pid)) throw new GameError('notInGame');
    if (pid !== this.current) throw new GameError('notYourTurn');

    fromR = Number(fromR); fromC = Number(fromC); toR = Number(toR); toC = Number(toC);
    const n = this.size;
    if (!inBounds(fromR, fromC, n) || !inBounds(toR, toC, n)) throw new GameError('illegalMove');
    const piece = this.board[fromR][fromC];
    if (sideOf(piece) !== this.turn) throw new GameError('noPieceHere');
    if (this.chain && (fromR !== this.chain.r || fromC !== this.chain.c)) throw new GameError('continueChain');

    const steps = this.legalSteps();
    const match = steps.find(s => s.from[0] === fromR && s.from[1] === fromC && s.to[0] === toR && s.to[1] === toC);
    if (!match) {
      // Give a helpful specific error when the player tried a non-capturing or sub-maximal move
      const hasCaps = steps.length > 0 && steps[0].jumped !== null;
      if (hasCaps) {
        const ownCaps = captureSequences(this.board, fromR, fromC, piece, this.intl);
        const triedSubCap = ownCaps.some(s => s.steps[0][0] === toR && s.steps[0][1] === toC);
        throw new GameError(triedSubCap ? 'mustMaxCapture' : 'mustCapture');
      }
      throw new GameError('illegalMove');
    }

    // Execute this single step
    this.board[fromR][fromC] = null;
    this.board[toR][toC] = piece;
    this.lastMove = { from: [fromR, fromC], to: [toR, toC], capture: Boolean(match.jumped) };

    if (match.jumped) {
      const jumpedList = this.chain ? [...this.chain.jumped, match.jumped] : [match.jumped];
      // Check if more mandatory jumps remain in this chain
      if (match.more) {
        this.chain = { r: toR, c: toC, jumped: jumpedList };
        this.touch();
        this.emit('capture', { player: pid, from: [fromR, fromC], to: [toR, toC], jumped: match.jumped, chain: true });
        return;
      }
      // Sequence finished: remove all jumped pieces (Turkish strike)
      for (const [jr, jc] of jumpedList) this.board[jr][jc] = null;
      this.chain = null;
      this.kingPlies = 0;
      this.emit('capture', { player: pid, from: [fromR, fromC], to: [toR, toC], jumped: match.jumped, removed: jumpedList, chain: false });
    } else {
      this.kingPlies = isKing(piece) ? this.kingPlies + 1 : 0;
      this.emit('move', { player: pid, from: [fromR, fromC], to: [toR, toC] });
    }

    // Crowning: only when landing on the far back rank at the END of the turn
    let crowned = false;
    if (!isKing(piece) && ((this.turn === 'w' && toR === 0) || (this.turn === 'b' && toR === n - 1))) {
      this.board[toR][toC] = piece.toUpperCase();
      crowned = true;
      this.emit('king', { player: pid, at: [toR, toC] });
    }
    void crowned;

    // Switch turns and check victory / draw
    this.turn = oppOf(this.turn);
    this.touch();

    const nextSteps = this.legalSteps();
    if (!nextSteps.length) {
      this.endRound(pid, 'win');
      return;
    }

    // Official draw checks: 25 full king-only moves (50 plies) or 3-fold repetition
    const h = this.positionHash();
    const seen = (this.history.get(h) || 0) + 1;
    this.history.set(h, seen);
    if (seen >= 3) {
      this.endRound(null, 'repetition');
      return;
    }
    if (this.kingPlies >= 50) {
      this.endRound(null, 'fiftyMoves');
      return;
    }
  }

  resign(pid) {
    if (this.phase !== 'play') throw new GameError('roundIsOver');
    if (!this.players.includes(pid)) throw new GameError('notInGame');
    const other = this.players.find(id => id !== pid);
    this.endRound(other, 'resign');
  }

  endRound(winner, reason) {
    if (winner && winner in this.scores) this.scores[winner]++;
    const target = this.settings.target;
    const matchWinner = winner && this.scores[winner] >= target ? winner : null;
    this.phase = matchWinner ? 'gameOver' : 'roundOver';
    this.winner = matchWinner;
    this.chain = null;
    this.roundResult = { winner, reason, scores: { ...this.scores }, gameOver: Boolean(matchWinner) };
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
      this.roundResult = { winner: other, reason: 'leave', scores: { ...this.scores }, gameOver: true };
    }
  }

  addPlayer() { throw new GameError('waitRoundEnd'); }

  view(pid) {
    const myTurn = this.phase === 'play' && this.current === pid;
    const legal = this.phase === 'play' ? this.legalSteps() : [];
    const cnt = this.counts();
    return {
      id: this.id,
      phase: this.phase,
      round: this.round,
      size: this.size,
      intl: this.intl,
      board: this.board,
      sides: this.sides,
      mySide: this.sideOfPlayer[pid] || 'w',
      turn: this.turn,
      current: this.phase === 'play' ? this.current : null,
      myTurn,
      chain: this.chain,
      mustCapture: legal.length > 0 && legal[0].jumped !== null,
      legal: myTurn ? legal : [],
      lastMove: this.lastMove,
      counts: cnt,
      kingPlies: this.kingPlies,
      players: this.players.map(id => ({
        id,
        side: this.sideOfPlayer[id],
        score: this.scores[id] || 0,
        pieces: cnt[this.sideOfPlayer[id]] || 0,
        kings: cnt[this.sideOfPlayer[id].toUpperCase()] || 0,
      })),
      settings: this.settings,
      turnStartedAt: this.turnStartedAt,
      roundResult: this.roundResult,
      winner: this.winner,
      events: this.events,
    };
  }
}

module.exports = { CheckersGame, GameError, DEFAULT_SETTINGS, OPTIONS, sanitizeSettings, captureSequences };
