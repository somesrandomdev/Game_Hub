'use strict';

// Minimax + alpha-beta bot for International Draughts (10x10) and Checkers (8x8).

const { captureSequences } = require('./game');

const sideOf = p => (p ? p.toLowerCase() : null);
const isKing = p => p === 'W' || p === 'B';
const oppOf = s => (s === 'w' ? 'b' : 'w');

function evaluate(board, side) {
  const n = board.length;
  let score = 0;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const p = board[r][c];
      if (!p) continue;
      const ps = sideOf(p);
      const sign = ps === side ? 1 : -1;
      let v = isKing(p) ? 330 : 100;
      if (!isKing(p)) {
        // Advancement toward crowning
        const adv = ps === 'w' ? (n - 1 - r) : r;
        v += adv * 6;
        // Back row defense bonus
        if ((ps === 'w' && r === n - 1) || (ps === 'b' && r === 0)) v += 14;
      }
      // Center control bonus
      const dc = Math.abs(c - (n - 1) / 2);
      const dr = Math.abs(r - (n - 1) / 2);
      v += Math.max(0, 12 - (dc + dr) * 2.5);
      score += sign * v;
    }
  }
  return score;
}

function applyFullMove(board, m, intl) {
  const n = board.length;
  const nb = board.map(row => row.slice());
  const [fr, fc] = m.from;
  const piece = nb[fr][fc];
  nb[fr][fc] = null;
  for (const [jr, jc] of m.jumped) nb[jr][jc] = null;
  const [tr, tc] = m.steps[m.steps.length - 1];
  const side = sideOf(piece);
  const crowns = !isKing(piece) && ((side === 'w' && tr === 0) || (side === 'b' && tr === n - 1));
  nb[tr][tc] = crowns ? piece.toUpperCase() : piece;
  return nb;
}

const DIRS = [[-1, -1], [-1, 1], [1, -1], [1, 1]];

function allMoves(board, side, intl) {
  const n = board.length;
  let maxCap = 0;
  const caps = [];
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const p = board[r][c];
      if (sideOf(p) !== side) continue;
      for (const s of captureSequences(board, r, c, p, intl)) {
        if (s.jumped.length > maxCap) maxCap = s.jumped.length;
        caps.push({ from: [r, c], steps: s.steps, jumped: s.jumped });
      }
    }
  }
  if (maxCap > 0) return intl ? caps.filter(m => m.jumped.length === maxCap) : caps;

  const quiet = [];
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const p = board[r][c];
      if (sideOf(p) !== side) continue;
      const king = isKing(p);
      const dirs = king ? DIRS : (side === 'w' ? [[-1, -1], [-1, 1]] : [[1, -1], [1, 1]]);
      for (const [dr, dc] of dirs) {
        if (intl && king) {
          let nr = r + dr, nc = c + dc;
          while (nr >= 0 && nr < n && nc >= 0 && nc < n && board[nr][nc] === null) {
            quiet.push({ from: [r, c], steps: [[nr, nc]], jumped: [] });
            nr += dr; nc += dc;
          }
        } else {
          const nr = r + dr, nc = c + dc;
          if (nr >= 0 && nr < n && nc >= 0 && nc < n && board[nr][nc] === null) {
            quiet.push({ from: [r, c], steps: [[nr, nc]], jumped: [] });
          }
        }
      }
    }
  }
  return quiet;
}

function search(board, side, rootSide, depth, alpha, beta, intl) {
  const moves = allMoves(board, side, intl);
  if (!moves.length) return side === rootSide ? -10000 - depth * 10 : 10000 + depth * 10;
  if (depth === 0) return evaluate(board, rootSide);

  const maximizing = side === rootSide;
  if (maximizing) {
    let best = -Infinity;
    for (const m of moves) {
      const val = search(applyFullMove(board, m, intl), oppOf(side), rootSide, depth - 1, alpha, beta, intl);
      if (val > best) best = val;
      if (best > alpha) alpha = best;
      if (beta <= alpha) break;
    }
    return best;
  }
  let best = Infinity;
  for (const m of moves) {
    const val = search(applyFullMove(board, m, intl), oppOf(side), rootSide, depth - 1, alpha, beta, intl);
    if (val < best) best = val;
    if (best < beta) beta = best;
    if (beta <= alpha) break;
  }
  return best;
}

function chooseStep(game) {
  const steps = game.legalSteps();
  if (!steps.length) return null;
  if (steps.length === 1) return steps[0];

  // If mid-chain, evaluate each continuation step
  if (game.chain) return steps[Math.floor(Math.random() * steps.length)];

  const full = game.legalFullMoves();
  if (!full.length) return steps[0];
  const depth = full.length > 16 ? 2 : 3;
  const side = game.turn;
  let bestVal = -Infinity;
  let bestMoves = [];
  for (const m of full) {
    const nb = applyFullMove(game.board, m, game.intl);
    const val = search(nb, oppOf(side), side, depth - 1, -Infinity, Infinity, game.intl) + (Math.random() - 0.5) * 8;
    if (val > bestVal) { bestVal = val; bestMoves = [m]; }
    else if (Math.abs(val - bestVal) < 1) bestMoves.push(m);
  }
  const pick = bestMoves[Math.floor(Math.random() * bestMoves.length)];
  return { from: pick.from, to: pick.steps[0] };
}

function act(game, pid) {
  if (game.phase !== 'play' || game.current !== pid) return false;
  const step = chooseStep(game);
  if (!step) return false;
  game.move(pid, step.from[0], step.from[1], step.to[0], step.to[1]);
  return true;
}

module.exports = { chooseStep, act, evaluate };
