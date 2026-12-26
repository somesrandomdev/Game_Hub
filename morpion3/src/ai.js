'use strict';

// Minimax with alpha-beta pruning for 3 Pions (Three Men's Morris / Tapatan).

const { findWinLine, ADJ_DIAG, ADJ_ORTHO } = require('./game');

const LINES_ORTHO = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8]];
const LINES_DIAG = [...LINES_ORTHO, [0, 4, 8], [2, 4, 6]];

function evaluate(board, root, diagonals) {
  const opp = 1 - root;
  const lines = diagonals ? LINES_DIAG : LINES_ORTHO;
  let score = 0;
  for (const [a, b, c] of lines) {
    let r = 0, o = 0;
    for (const i of [a, b, c]) {
      if (board[i] === root) r++;
      else if (board[i] === opp) o++;
    }
    if (r === 2 && o === 0) score += 18;
    if (o === 2 && r === 0) score -= 22;
  }
  if (board[4] === root) score += diagonals ? 12 : 6;
  else if (board[4] === opp) score -= diagonals ? 12 : 6;
  return score;
}

function genMoves(board, placed, turn, diagonals) {
  if (placed[turn] < 3) {
    const out = [];
    for (let i = 0; i < 9; i++) if (board[i] === null) out.push({ type: 'place', to: i });
    return out;
  }
  const adj = diagonals ? ADJ_DIAG : ADJ_ORTHO;
  const out = [];
  for (let i = 0; i < 9; i++) {
    if (board[i] !== turn) continue;
    for (const nb of adj[i]) if (board[nb] === null) out.push({ type: 'move', from: i, to: nb });
  }
  return out;
}

function search(board, placed, turn, root, depth, alpha, beta, diagonals) {
  const opp = 1 - turn;
  if (findWinLine(board, opp, diagonals)) return opp === root ? 1000 + depth : -1000 - depth;
  const moves = genMoves(board, placed, turn, diagonals);
  if (!moves.length) return turn === root ? -1000 - depth : 1000 + depth;
  if (depth === 0) return evaluate(board, root, diagonals);

  const maxing = turn === root;
  let best = maxing ? -Infinity : Infinity;
  for (const m of moves) {
    const nb = board.slice();
    const np = placed.slice();
    if (m.type === 'place') { nb[m.to] = turn; np[turn]++; }
    else { nb[m.from] = null; nb[m.to] = turn; }
    const v = search(nb, np, opp, root, depth - 1, alpha, beta, diagonals);
    if (maxing) {
      if (v > best) best = v;
      if (best > alpha) alpha = best;
    } else {
      if (v < best) best = v;
      if (best < beta) beta = best;
    }
    if (beta <= alpha) break;
  }
  return best;
}

function chooseMove(game) {
  const moves = game.legalActions(game.turn);
  if (!moves.length) return null;
  if (moves.length === 1) return moves[0];
  const root = game.turn;
  const diag = game.settings.diagonals;
  const depth = 5;
  let bestVal = -Infinity;
  let best = [];
  for (const m of moves) {
    const nb = game.board.slice();
    const np = game.placed.slice();
    if (m.type === 'place') { nb[m.to] = root; np[root]++; }
    else { nb[m.from] = null; nb[m.to] = root; }
    const val = search(nb, np, 1 - root, root, depth - 1, -Infinity, Infinity, diag);
    if (val > bestVal) { bestVal = val; best = [m]; }
    else if (val === bestVal) best.push(m);
  }
  return best[Math.floor(Math.random() * best.length)];
}

function act(game, pid) {
  if (game.phase !== 'play' || game.current !== pid) return false;
  const m = chooseMove(game);
  if (!m) return false;
  if (m.type === 'place') game.place(pid, m.to);
  else game.move(pid, m.from, m.to);
  return true;
}

module.exports = { chooseMove, act };
