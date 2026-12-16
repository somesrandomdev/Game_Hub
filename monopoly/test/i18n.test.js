'use strict';

// Monopoly's own words (public/js/i18n.js) on top of the platform's.

const test = require('node:test');
const assert = require('node:assert/strict');
const board = require('../public/board.json');
const { load, gameTests } = require('../../test/i18n.helper');

const loaded = gameTests('monopoly', {
  families: {
    'sq.': board.squares.map((_, i) => i),
    'chance.': board.chance.map((_, i) => i),
    'chest.': board.chest.map((_, i) => i),
    'explain.buy.': ['street', 'rail', 'util'],
    'opt.': ['noLimit', 'minutes', 'off', 'props', 'seconds'],
  },
  // someone leaving is said by the platform
  silentEvents: ['leave'],
  // a square's short name exists only where the full one doesn't fit
  mayDiffer: k => /^sq\.\d+\.short$/.test(k),
});

test('every square has a short name for the board, with no break mark left in it', async () => {
  await loaded;
  const { sqName, sqShort, has } = await load('monopoly/public/js/i18n.js');
  board.squares.forEach((sq, i) => {
    assert.ok(sqShort(i), `sq.${i} has no short name`);
    assert.ok(!sqShort(i).includes('·'), `sq.${i} keeps its break marks: ${sqShort(i)}`);
    assert.ok(sqName(i).length > 0, `sq.${i} has no name`);
  });
  assert.equal(has('sq.0'), true);
  assert.equal(has('sq.40'), false);
});

test('money and names follow the language', async () => {
  await loaded;
  const { money, sqName, sqShort, setLang, getLang } = await load('monopoly/public/js/i18n.js');
  setLang('en');
  assert.equal(getLang(), 'en');
  assert.equal(money(1500), '$1,500');
  assert.equal(sqName(39), 'Boardwalk');
  assert.equal(sqName(1), 'Mediterranean Avenue');
  setLang('fr');
  assert.match(money(1500), /^1\s500 €$/);
  assert.equal(sqName(39), 'Rue de la Paix');
  assert.ok(sqShort(1).length <= sqName(1).length);
  setLang('en');
});
