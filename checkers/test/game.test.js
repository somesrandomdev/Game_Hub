'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { CheckersGame, sanitizeSettings } = require('../src/game');
const { act } = require('../src/ai');

test('settings are sanitized', () => {
  const s = sanitizeSettings({ variant: 1, target: 3, turnTimer: 999, bogus: true });
  assert.equal(s.variant, 1);
  assert.equal(s.target, 3);
  assert.equal(s.turnTimer, 0);
  assert.equal(s.bogus, undefined);
});

test('FMJD 10x10 setup: 20 white and 20 black men on dark squares, white moves first', () => {
  const g = new CheckersGame(['w1', 'b1'], { variant: 0 });
  assert.equal(g.size, 10);
  assert.deepEqual(g.counts(), { w: 20, b: 20, W: 0, B: 0 });
  assert.equal(g.current, 'w1');
  // Bottom-left (9, 0) must be a dark square with a white piece
  assert.equal(g.board[9][0], 'w');
  assert.equal(g.board[9][1], null);
  assert.equal(g.legalSteps().length, 9);
});

test('FMJD official rules: backward man capture, mandatory majority capture, and Turkish strike', () => {
  const g = new CheckersGame(['w1', 'b1'], { variant: 0 });
  g.board = Array.from({ length: 10 }, () => Array(10).fill(null));
  // White man at (5, 4) can capture 1 piece forward-left OR 2 pieces backward-right -> forward-right!
  g.board[5][4] = 'w';
  g.board[4][3] = 'b'; // single capture path -> (3, 2)
  g.board[6][5] = 'b'; // double capture path -> (7, 6) -> (5, 8)
  g.board[6][7] = 'b';

  const steps = g.legalSteps();
  assert.equal(steps.length, 1, 'majority capture rule allows only the 2-capture path');
  assert.deepEqual(steps[0].to, [7, 6]);
  assert.equal(steps[0].more, true);

  // Attempting the 1-capture path is rejected with mustMaxCapture
  assert.throws(() => g.move('w1', 5, 4, 3, 2), err => err.code === 'mustMaxCapture');

  // Step 1 of multi-capture: jumped piece remains on board (Turkish strike) until chain ends
  g.move('w1', 5, 4, 7, 6);
  assert.equal(g.current, 'w1');
  assert.ok(g.chain);
  assert.equal(g.board[6][5], 'b');

  // Step 2 completes the chain and removes both jumped pieces
  g.move('w1', 7, 6, 5, 8);
  assert.equal(g.chain, null);
  assert.equal(g.board[6][5], null);
  assert.equal(g.board[6][7], null);
  assert.equal(g.board[5][8], 'w');
  assert.equal(g.board[4][3], 'b'); // the 1-capture piece was not on the max path
  assert.equal(g.counts().b, 1);
  assert.equal(g.phase, 'play');
});

test('FMJD official rule: passing through back rank mid-capture does NOT crown', () => {
  const g = new CheckersGame(['w1', 'b1'], { variant: 0 });
  g.board = Array.from({ length: 10 }, () => Array(10).fill(null));
  g.board[2][1] = 'w';
  g.board[1][2] = 'b'; // jump to (0, 3) on back rank
  g.board[1][4] = 'b'; // continue jump to (2, 5)
  g.board[9][8] = 'b'; // keep black alive

  g.move('w1', 2, 1, 0, 3);
  assert.equal(g.board[0][3], 'w', 'not crowned mid-chain');
  g.move('w1', 0, 3, 2, 5);
  assert.equal(g.board[2][5], 'w', 'finished off back rank so remains a man');
});

test('FMJD official rule: flying king captures at long range', () => {
  const g = new CheckersGame(['w1', 'b1'], { variant: 0 });
  g.board = Array.from({ length: 10 }, () => Array(10).fill(null));
  g.board[8][1] = 'W';
  g.board[4][5] = 'b';
  g.board[0][9] = 'b'; // keep black alive
  const steps = g.legalSteps();
  // Flying king at (8,1) jumping (4,5) can land on (3,6), (2,7), or (1,8)
  assert.deepEqual(steps.map(s => s.to).sort(), [[1, 8], [2, 7], [3, 6]]);
  g.move('w1', 8, 1, 2, 7);
  assert.equal(g.board[4][5], null);
  assert.equal(g.board[2][7], 'W');
});

test('Classic 8x8 variant: 12 pieces, forward-only men, crowning ends turn', () => {
  const g = new CheckersGame(['w1', 'b1'], { variant: 1 });
  assert.equal(g.size, 8);
  assert.deepEqual(g.counts(), { w: 12, b: 12, W: 0, B: 0 });
  g.board = Array.from({ length: 8 }, () => Array(8).fill(null));
  g.board[2][1] = 'w';
  g.board[1][2] = 'b';
  g.board[1][4] = 'b';
  g.board[7][6] = 'b';
  // Crowns at (0,3) and turn immediately ends (does NOT jump (1,4))
  g.move('w1', 2, 1, 0, 3);
  assert.equal(g.board[0][3], 'W');
  assert.equal(g.chain, null);
  assert.equal(g.current, 'b1');
});

test('simulated bot games finish cleanly without errors (both 10x10 and 8x8)', () => {
  for (const variant of [0, 1]) {
    for (let k = 0; k < 2; k++) {
      const g = new CheckersGame(['a', 'b'], { variant, target: 1 });
      let plies = 0;
      while (g.phase === 'play' && plies < 400) {
        assert.equal(act(g, g.current), true);
        plies++;
      }
      assert.notEqual(g.phase, 'play');
    }
  }
});
