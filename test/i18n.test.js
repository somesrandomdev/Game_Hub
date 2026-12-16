'use strict';

// The words every screen shares (shared/i18n.js): the same keys in English and in French,
// every key the shell asks for, every message the server can send, and no icon drawn as an
// emoji. Each game's own words are checked in its own test/i18n.test.js.

const test = require('node:test');
const assert = require('node:assert/strict');
const { PLATFORM_ERRORS, PLATFORM_SYSTEM } = require('../lib/messages');
const { read, platform, usedKeys, dynamicPrefixes, problems } = require('./i18n.helper');

const loaded = (async () => {
  const P = await platform();
  const code = read('shared/shell.js');
  // the shell asks each game for its tagline, its start button, its rules and the names of its settings
  const borrowed = ['home.tagline', 'lobby.start', 'rules.html', 'set.${s.key}', 'set.${s.key}.hint'];
  const report = problems({ DICTS: P.DICTS, own: lang => Object.keys(P.DICTS[lang]), used: usedKeys(code), dynamic: dynamicPrefixes(code), borrowed });
  const server = [...Object.keys(PLATFORM_ERRORS).map(c => `err.${c}`), ...Object.keys(PLATFORM_SYSTEM).map(c => `sys.${c}`)];
  return { ...P, report, server };
})();

test('English and French have the same keys', async () => {
  const { report } = await loaded;
  assert.deepEqual(report.enOnly, []);
  assert.deepEqual(report.frOnly, []);
});

test('the shell only asks for keys that exist, in both languages', async () => {
  const { report } = await loaded;
  assert.deepEqual(report.missing, []);
  // what it builds at run time (rooms.status.playing, privacy.locked, …) has a family to draw from
  assert.deepEqual(report.noSuchPrefix, []);
  // and nothing else the shell says is missing in English (English used to lean on the server's own text)
  assert.equal(report.frOnly.length + report.enOnly.length, 0);
});

test('every message the server can send has words in both languages', async () => {
  const { DICTS, server } = await loaded;
  assert.deepEqual(server.filter(k => !(k in DICTS.en) || !(k in DICTS.fr)), []);
});

test('a key says the same thing, with the same placeholders, in both languages', async () => {
  const { report } = await loaded;
  assert.deepEqual(report.types, []);
  assert.deepEqual(report.placeholders, []);
});

test('no emoji stands in for an icon', async () => {
  const { report } = await loaded;
  assert.deepEqual(report.emoji, []);
});

test('words follow the language', async () => {
  const { t, has, setLang, getLang } = await loaded;
  setLang('en');
  assert.equal(getLang(), 'en');
  assert.equal(t('rooms.status.playing'), 'in game');
  assert.equal(t('rooms.desc', { host: 'Lina', n: 1 }), "Lina's room · 1 player");
  assert.equal(t('rooms.desc', { host: 'Lina', n: 3 }), "Lina's room · 3 players");
  setLang('fr');
  assert.equal(t('rooms.status.playing'), 'en jeu');
  assert.equal(t('rooms.desc', { host: 'Lina', n: 1 }), 'Salle de Lina · 1 joueur');
  assert.equal(t('rooms.desc', { host: 'Lina', n: 2 }), 'Salle de Lina · 2 joueurs');
  assert.equal(has('no.such.key'), false);
  assert.equal(t('no.such.key'), 'no.such.key');
  assert.equal(t('err.roomNotFound', { code: 'ABCD' }), 'Aucune salle avec le code ABCD');
  setLang('en');
});
