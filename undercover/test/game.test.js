'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { UndercoverGame, sanitizeSettings, roleCounts } = require('../src/game');
const { wordsMatch, PAIRS } = require('../src/words');
const { act } = require('../src/ai');

test('settings and role counts always give Civilians a strict majority', () => {
  const s = sanitizeSettings({ undercovers: 3, mrWhite: 2, target: 15, turnTimer: 30, bad: 1 });
  assert.equal(s.undercovers, 3);
  assert.equal(s.mrWhite, 2);
  assert.equal(s.bad, undefined);
  for (let n = 3; n <= 16; n++) {
    const c = roleCounts(n, { undercovers: 0, mrWhite: -1 });
    assert.ok(c.civilians > c.undercovers + c.mrWhite, `n=${n}: ${JSON.stringify(c)}`);
    assert.equal(c.civilians + c.undercovers + c.mrWhite, n);
    const extreme = roleCounts(n, { undercovers: 3, mrWhite: 2 });
    assert.ok(extreme.civilians > extreme.undercovers + extreme.mrWhite, `extreme n=${n}`);
  }
});

test('official privacy & speaking order: Undercover does not see role; Mr. White never starts cycle 1', () => {
  for (let k = 0; k < 30; k++) {
    const g = new UndercoverGame(['p1', 'p2', 'p3', 'p4', 'p5'], { undercovers: 1, mrWhite: 1 });
    const mw = g.players.find(id => g.roles[id] === 'mrWhite');
    const uc = g.players.find(id => g.roles[id] === 'undercover');
    const civ = g.players.find(id => g.roles[id] === 'civilian');

    // Official rule: Mr. White NEVER speaks first in cycle 1
    assert.notEqual(g.order[0], mw);

    // Privacy: Undercover & Civilian views look identical (no role leaked while alive)
    const ucV = g.view(uc);
    const civV = g.view(civ);
    const mwV = g.view(mw);
    assert.equal(ucV.isMrWhite, false);
    assert.equal(civV.isMrWhite, false);
    assert.equal(mwV.isMrWhite, true);
    assert.equal(mwV.myWord, null);
    assert.notDeepEqual(ucV.myWord, civV.myWord);
    assert.ok(ucV.players.every(p => p.role === null));
  }
});

test('cannot say own secret word in clue; tie triggers runoff then skips on second tie', () => {
  const g = new UndercoverGame(['p1', 'p2', 'p3', 'p4'], { undercovers: 1, mrWhite: 0, target: 0 });
  const first = g.currentSpeaker;
  const word = g.secretWordFor(first);
  assert.throws(() => g.submitClue(first, word.en), err => err.code === 'wordForbidden');
  assert.throws(() => g.submitClue(first, `very ${word.fr}!`), err => err.code === 'wordForbidden');
  // Multi-word secret phrases (e.g. "Lunettes de soleil", "Ice cream") must also be blocked inside longer clues
  const multiIdx = PAIRS.findIndex(([enA, enB, frA, frB]) => [enA, enB, frA, frB].some(w => w.includes(' ')));
  assert.ok(multiIdx >= 0);
  const gm = new UndercoverGame(['p1', 'p2', 'p3'], { undercovers: 1, mrWhite: 0 }, { rng: () => multiIdx / PAIRS.length });
  const mw = gm.secretWordFor(gm.currentSpeaker);
  assert.throws(() => gm.submitClue(gm.currentSpeaker, `very ${mw.fr}!`), err => err.code === 'wordForbidden');
  assert.throws(() => gm.submitClue(gm.currentSpeaker, `my ${mw.en} here`), err => err.code === 'wordForbidden');

  for (let i = 0; i < 4; i++) g.submitClue(g.currentSpeaker, `clue ${i}`);
  assert.equal(g.stage, 'vote');

  // Create a 2-2 tie between p1 and p2
  g.vote('p1', 'p2'); g.vote('p3', 'p2');
  g.vote('p2', 'p1'); g.vote('p4', 'p1');
  assert.equal(g.stage, 'vote');
  assert.deepEqual(new Set(g.runoff), new Set(['p1', 'p2']));
  // Cannot vote for someone outside the runoff
  assert.throws(() => g.vote('p1', 'p3'), err => err.code === 'notInRunoff');
  // Second tie skips elimination and starts cycle 2
  g.vote('p1', 'p2'); g.vote('p3', 'p2');
  g.vote('p2', 'p1'); g.vote('p4', 'p1');
  assert.equal(g.stage, 'describe');
  assert.equal(g.cycle, 2);
  assert.equal(g.eliminated.length, 0);
});

test('official Mr. White last chance: right guess wins immediately (+6 pts)', () => {
  const g = new UndercoverGame(['p1', 'p2', 'p3', 'p4', 'p5'], { undercovers: 1, mrWhite: 1, target: 0 });
  const mw = g.players.find(id => g.roles[id] === 'mrWhite');
  for (let i = 0; i < 5; i++) g.submitClue(g.currentSpeaker, `hint ${i}`);
  for (const id of g.alive) {
    const target = id === mw ? g.alive.find(x => x !== mw) : mw;
    g.vote(id, target);
  }
  assert.equal(g.stage, 'whiteGuess');
  assert.equal(g.whiteCandidate, mw);

  // Guess French word with accent/article variation
  assert.equal(wordsMatch('le café', 'Café'), true);
  g.guessWord(mw, g.pair.civilian.fr.toUpperCase());
  assert.equal(g.phase, 'gameOver');
  assert.equal(g.roundResult.winningSide, 'mrWhite');
  assert.equal(g.roundResult.reason, 'whiteGuessed');
  assert.equal(g.scores[mw], 6);
});

test('curated bilingual word bank has 60+ distinct pairs and 100 bot games finish cleanly', () => {
  assert.ok(PAIRS.length >= 60);
  for (const [enA, enB, frA, frB, cEn, cFr] of PAIRS) {
    assert.ok(enA && enB && frA && frB && cEn.length >= 3 && cFr.length >= 3);
  }
  for (let k = 0; k < 100; k++) {
    const n = 3 + (k % 8);
    const ids = Array.from({ length: n }, (_, i) => `p${i}`);
    const g = new UndercoverGame(ids, { target: 0 });
    let guard = 0;
    while (g.phase === 'play' && guard < 300) {
      if (g.stage === 'describe') act(g, g.currentSpeaker);
      else if (g.stage === 'vote') {
        const nextVoter = g.alive.find(id => !(id in g.votes));
        act(g, nextVoter);
      } else if (g.stage === 'whiteGuess') {
        act(g, g.whiteCandidate);
      }
      guard++;
    }
    assert.equal(g.phase, 'gameOver');
    assert.ok(g.roundResult.winningSide);
  }
});
