'use strict';

// The hub's own words (hub/strings.js) on top of the platform's.

const test = require('node:test');
const assert = require('node:assert/strict');
const { read, load, platform, usedKeys, dynamicPrefixes, problems } = require('./i18n.helper');

const loaded = (async () => {
  const P = await platform();
  const { STRINGS } = await load('hub/strings.js');
  P.addStrings(STRINGS);
  const code = ['hub/hub.js', 'hub/index.html'].map(read).join('\n');
  const report = problems({
    DICTS: P.DICTS,
    own: lang => Object.keys(STRINGS[lang]),
    used: usedKeys(code),
    dynamic: dynamicPrefixes(code),
    families: { 'rooms.status.': ['lobby', 'playing', 'finished'], 'rooms.privacy.': ['locked', 'approval'] },
  });
  return { ...P, STRINGS, report, code };
})();

test('English and French have the same keys', async () => {
  const { STRINGS } = await loaded;
  assert.deepEqual(Object.keys(STRINGS.en).sort(), Object.keys(STRINGS.fr).sort());
});

test('the hub only asks for keys that exist, in both languages', async () => {
  const { report } = await loaded;
  assert.deepEqual(report.missing, []);
  assert.deepEqual(report.noSuchPrefix, []);
  assert.deepEqual(report.family, []);
});

test('a key says the same thing, with the same placeholders, in both languages', async () => {
  const { report } = await loaded;
  assert.deepEqual(report.types, []);
  assert.deepEqual(report.placeholders, []);
});

test('no emoji stands in for an icon', async () => {
  const { report } = await loaded;
  assert.deepEqual(report.emoji, []);
  // nor in the page itself
  assert.doesNotMatch(read('hub/index.html') + read('hub/hub.js'), /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/u);
});

test('a room reads the same way in both languages', async () => {
  const { t, setLang } = await loaded;
  setLang('en');
  assert.equal(t('game.rooms', { n: 1 }), '1 room open');
  assert.equal(t('game.rooms', { n: 2 }), '2 rooms open');
  assert.equal(t('join.desc', { host: 'Lina', n: 3, max: 8 }), "Lina's room · 3/8 players");
  setLang('fr');
  assert.equal(t('game.rooms', { n: 1 }), '1 salle ouverte');
  assert.equal(t('game.rooms', { n: 2 }), '2 salles ouvertes');
  assert.equal(t('join.desc', { host: 'Lina', n: 3, max: 8 }), 'Salle de Lina · 3/8 joueurs');
  setLang('en');
});
