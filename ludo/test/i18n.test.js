'use strict';

// Ludo's own words (public/js/i18n.js) on top of the platform's.

const test = require('node:test');
const assert = require('node:assert/strict');
const { load, gameTests } = require('../../test/i18n.helper');

const loaded = gameTests('ludo', {
  families: {
    'color.': ['red', 'green', 'yellow', 'blue'],
    'place.': [1, 2, 3, 4],
    'bubble.again.': ['capture', 'home'],
    // what the log can say beyond the events themselves
    'ev.': ['back', 'backOut', 'out', 'raid', 'timeout', 'leave', 'roundOver'],
  },
  // the turn itself has no line: the board shows whose it is
  silentEvents: ['turn'],
});

test('each place reads as a rank, in both languages', async () => {
  await loaded;
  const { t, setLang } = await load('ludo/public/js/i18n.js');
  for (const lang of ['en', 'fr']) {
    setLang(lang);
    const names = [1, 2, 3, 4].map(n => t(`place.${n}`));
    assert.deepEqual(names.filter(n => n.startsWith('place.')), [], lang);
    assert.equal(new Set(names).size, 4, lang);
  }
  setLang('en');
});
