'use strict';

// UNO's own words (public/js/i18n.js) on top of the platform's.

const test = require('node:test');
const assert = require('node:assert/strict');
const { load, gameTests } = require('../../test/i18n.helper');

const COLORS = ['red', 'yellow', 'green', 'blue', 'pink', 'teal', 'orange', 'purple'];
const VALUES = ['skip', 'reverse', 'draw2', 'wild', 'wild4', 'draw1', 'draw5', 'wild2', 'wildColor', 'skipAll', 'flip'];

const loaded = gameTests('uno', {
  files: ['public/js/app.js', 'public/js/cards.js', 'public/index.html'],
  families: {
    'color.': COLORS,
    'value.': VALUES,
    'side.': ['light', 'dark'],
    'sort.': ['color', 'value', 'none'],
    'bonus.': ['catch', 'combo', 'finish', 'streak'],
    'log.reason.': ['draw1', 'draw2', 'draw5', 'wild2', 'wild4', 'wildColor', 'caught', 'challenge'],
    // one line in the log for every event the engine emits
    'log.': ['abandoned', 'bonus', 'caught', 'challenge', 'draw', 'finished', 'flip', 'jumpIn', 'leave', 'pass', 'play', 'reshuffle', 'reverse', 'rotate', 'roundOver', 'roundStart', 'skip', 'swap', 'uno'],
  },
  // UNO names its log lines log.<event>
  logOf: type => `log.${type}`,
});

test('a card is named from its colour and its value, in both languages', async () => {
  await loaded;
  const { t, setLang } = await load('uno/public/js/i18n.js');
  setLang('en');
  assert.equal(t('cardName', { color: 'green', value: 'reverse' }), 'Green Reverse');
  setLang('fr');
  assert.equal(t('cardName', { color: 'green', value: 'reverse' }), 'Inversion verte');
  setLang('en');
  assert.equal(t('no.such.key'), 'no.such.key');
});
