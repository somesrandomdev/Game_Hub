'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { Morpion3Game, sanitizeSettings } = require('../src/game');
const { act } = require('../src/ai');

test('settings are sanitized', () => {
  const s = sanitizeSettings({ target: 5, diagonals: false, turnTimer: 30, bad: 1 });
  assert.equal(s.target, 5);
  assert.equal(s.diagonals, false);
  assert.equal(s.turnTimer, 30);
  assert.equal(s.bad, undefined);
});

test('Phase 1 placement: win immediately on 3 in a row', () => {
  const g = new Morpion3Game(['a', 'b'], { target: 1, diagonals: true });
  g.place('a', 0);
  g.place('b', 1);
  g.place('a', 4);
  g.place('b', 2);
  g.place('a', 8); // diagonal 0-4-8!
  assert.equal(g.phase, 'gameOver');
  assert.equal(g.winner, 'a');
  assert.deepEqual(g.winLine, [0, 4, 8]);
});

test('Phase 2 movement: sliding along connected lines only, diagonals toggle respected', () => {
  const g = new Morpion3Game(['a', 'b'], { target: 2, diagonals: false });
  // Place all 6 without winning
  g.place('a', 0); g.place('b', 1);
  g.place('a', 2); g.place('b', 3);
  g.place('a', 5); g.place('b', 8);
  assert.equal(g.stage, 'move');
  // Cannot place a 4th pawn
  assert.throws(() => g.place('a', 4), err => err.code === 'notPlacing');
  // With diagonals OFF, corner 0 cannot slide diagonally to center 4
  assert.throws(() => g.move('a', 0, 4), err => err.code === 'notAdjacent');
  // Slide 5 -> 4 orthogonally is legal
  g.move('a', 5, 4);
  assert.equal(g.board[4], 0);
  assert.equal(g.board[5], null);
});

test('3-fold repetition draws the round and alternates first player on nextRound', () => {
  const g = new Morpion3Game(['a', 'b'], { target: 3, diagonals: true });
  g.place('a', 0); g.place('b', 1);
  g.place('a', 2); g.place('b', 6);
  g.place('a', 7); g.place('b', 8);
  assert.equal(g.stage, 'move');
  // Repeat back-and-forth without winning: a moves 0<->3, b moves 8<->5
  for (let i = 0; i < 6 && g.phase === 'play'; i++) {
    g.move('a', i % 2 === 0 ? 0 : 3, i % 2 === 0 ? 3 : 0);
    if (g.phase !== 'play') break;
    g.move('b', i % 2 === 0 ? 8 : 5, i % 2 === 0 ? 5 : 8);
  }
  assert.equal(g.phase, 'roundOver');
  assert.equal(g.roundResult.winner, null);
  assert.equal(g.roundResult.reason, 'repetition');
  g.nextRound();
  assert.equal(g.round, 2);
  assert.equal(g.current, 'b'); // alternated!
});

test('50 simulated bot matches finish cleanly', () => {
  for (let k = 0; k < 50; k++) {
    const g = new Morpion3Game(['a', 'b'], { target: 1, diagonals: k % 2 === 0 });
    let steps = 0;
    while (g.phase === 'play' && steps < 100) {
      assert.equal(act(g, g.current), true);
      steps++;
    }
    assert.notEqual(g.phase, 'play');
  }
});
