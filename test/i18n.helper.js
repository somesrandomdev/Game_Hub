'use strict';

// What the words of the hub and of every game have to get right, in one place. Each test
// file runs in its own process and loads one dictionary: the platform's, then its own.

const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const test = require('node:test');
const assert = require('node:assert/strict');

const ROOT = path.join(__dirname, '..');
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const LANGS = ['en', 'fr'];

async function load(rel) {
  globalThis.navigator ??= { language: 'en-US' };
  return import(pathToFileURL(path.join(ROOT, rel)).href);
}

// The platform's words (shared/i18n.js), loaded once.
let platformPromise;
const platform = () => (platformPromise ??= load('shared/i18n.js'));

// A game's words: its dictionary is merged into the platform's as it loads; what it brought
// is what it exports.
async function game(name) {
  const P = await platform();
  const G = await load(`${name}/public/js/i18n.js`);
  return { DICTS: P.DICTS, own: lang => Object.keys(G.DICTS[lang]) };
}

// Every key a client asks for by its name: t('…'), has('…') and the data-i18n attributes.
function usedKeys(code) {
  const used = new Set();
  for (const m of code.matchAll(/\b(?:t|has)\(\s*(['"])([^'"]+)\1/g)) used.add(m[2]);
  // (one built in a template, data-i18n="privacy.${p}", is a family: see dynamicPrefixes)
  for (const m of code.matchAll(/data-i18n(?:-[a-z]+)?="([^"]+)"/g)) if (!m[1].includes('${')) used.add(m[1]);
  return used;
}

// Keys a client builds at run time from what it knows: 'ev.' + an event's type.
function dynamicPrefixes(code) {
  return [...new Set([
    ...[...code.matchAll(/\b(?:t|has)\(\s*`([a-z][a-zA-Z0-9]*(?:\.[A-Za-z0-9_-]+)*\.)\$\{/g)].map(m => m[1]),
    ...[...code.matchAll(/data-i18n(?:-[a-z]+)?="([a-z][a-zA-Z0-9]*(?:\.[A-Za-z0-9_-]+)*\.)\$\{/g)].map(m => m[1]),
  ])];
}

// A game's settings as its client lists them: [{ key, hint }].
function settings(code) {
  return [...code.matchAll(/\{\s*key:\s*'([a-zA-Z]+)'(,\s*hint:\s*(true|false))?/g)].map(m => ({ key: m[1], hint: m[3] === 'true' }));
}

// The event types a game's engine emits.
function emittedTypes(engineCode) {
  return [...new Set([...engineCode.matchAll(/emit\('([a-zA-Z]+)'/g)].map(m => m[1]))];
}

const spots = s => [...String(s).matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort().join(',');
// an emoji, or a symbol that would stand in for a drawn icon (an arrow inside a sentence is typography)
const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}]/u;

// Everything wrong with one dictionary, by kind, so each test can say one thing.
// `borrowed`: keys the page asks for but doesn't bring itself.
function problems({ DICTS, own, used = new Set(), families = {}, frMayAdd = () => false, emojiAllowed = () => false, dynamic = [], borrowed = [], mayDiffer = () => false }) {
  const out = { enOnly: [], frOnly: [], missing: [], family: [], placeholders: [], types: [], emoji: [], noSuchPrefix: [] };
  const skip = new Set(borrowed);
  const en = new Set(own('en'));
  const fr = new Set(own('fr'));
  // `mayDiffer`: a key one language may need and the other not (a shorter name for a narrow square)
  for (const k of [...en].sort()) if (!fr.has(k) && !mayDiffer(k)) out.enOnly.push(k);
  for (const k of [...fr].sort()) if (!en.has(k) && !frMayAdd(k) && !mayDiffer(k)) out.frOnly.push(k);

  for (const k of [...used].sort()) {
    if (skip.has(k)) continue;
    if (!(k in DICTS.en)) out.missing.push(`en: ${k}`);
    if (!(k in DICTS.fr)) out.missing.push(`fr: ${k}`);
  }
  for (const prefix of dynamic) {
    if (skip.has(prefix)) continue;
    // the family may be the platform's (rooms.status.playing on the hub)
    if (![...en, ...used, ...Object.keys(DICTS.en), ...borrowed].some(k => k.startsWith(prefix))) out.noSuchPrefix.push(prefix);   // (a game lends the shell some families)
  }
  for (const [prefix, values] of Object.entries(families)) {
    for (const v of values) for (const lang of LANGS) {
      if (!(`${prefix}${v}` in DICTS[lang])) out.family.push(`${lang}: ${prefix}${v}`);
    }
  }

  for (const k of [...en].sort()) {
    if (!fr.has(k)) continue;
    const a = DICTS.en[k];
    const b = DICTS.fr[k];
    if (typeof a !== typeof b) out.types.push(k);
    else if (typeof a === 'string' && spots(a) !== spots(b)) out.placeholders.push(`${k}: {${spots(a)}} against {${spots(b)}}`);
  }
  for (const lang of LANGS) {
    for (const k of own(lang)) {
      const v = DICTS[lang][k];
      if (typeof v === 'string' && !emojiAllowed(k) && EMOJI.test(v)) out.emoji.push(`${lang}: ${k}`);
    }
  }
  return out;
}

// The tests every game's words have to pass. Returns the promise of what was loaded, for the
// tests a game adds. `families` lists what the client builds at run time ({ 'ev.': [...] }).
function gameTests(name, { families = {}, files = ['public/js/app.js', 'public/index.html'], silentEvents = [], logOf = type => `ev.${type}`, emojiAllowed = () => false, mayDiffer = () => false } = {}) {
  const loaded = (async () => {
    const { DICTS, own } = await game(name);
    const gameCode = files.map(f => read(`${name}/${f}`)).join('\n');
    const messages = require(path.join(ROOT, name, 'src', 'messages.js'));
    const server = [...Object.keys(messages.ERRORS).map(c => `err.${c}`), ...Object.keys(messages.SYSTEM).map(c => `sys.${c}`)];
    const emitted = emittedTypes(read(`${name}/src/game.js`));
    const report = problems({ DICTS, own, used: usedKeys(gameCode), families, dynamic: dynamicPrefixes(gameCode), emojiAllowed, mayDiffer });
    return { DICTS, own, gameCode, server, emitted, report };
  })();
  const inBoth = (DICTS, k) => k in DICTS.en && k in DICTS.fr;

  test('English and French have the same keys', async () => {
    const { report } = await loaded;
    assert.deepEqual(report.enOnly, []);
    assert.deepEqual(report.frOnly, []);
  });

  test('every key the client asks for exists, in both languages', async () => {
    const { report } = await loaded;
    assert.deepEqual(report.missing, []);
    assert.deepEqual(report.noSuchPrefix, []);
  });

  test('the shell finds in this game what it asks of every game', async () => {
    const { DICTS } = await loaded;
    // the shell's own words are the platform's; a game brings its tagline, its start button and its rules
    const asked = [...usedKeys(read('shared/shell.js'))].filter(k => !k.includes('${'));
    assert.deepEqual(asked.filter(k => !inBoth(DICTS, k)), []);
  });

  test('what is built at run time has words, in both languages', async () => {
    const { report } = await loaded;
    assert.deepEqual(report.family, []);
  });

  test('every event has a line for the log, in both languages', async () => {
    const { DICTS, emitted } = await loaded;
    assert.deepEqual(emitted.filter(type => !silentEvents.includes(type) && !inBoth(DICTS, logOf(type))).map(type => logOf(type)), []);
  });

  test('every setting has a name, and a hint where it shows one', async () => {
    const { DICTS, gameCode } = await loaded;
    const listed = settings(gameCode);
    assert.ok(listed.length > 0, 'no settings found in the client');
    const missing = [];
    for (const s of listed) {
      if (!inBoth(DICTS, `set.${s.key}`)) missing.push(`set.${s.key}`);
      if (s.hint && !inBoth(DICTS, `set.${s.key}.hint`)) missing.push(`set.${s.key}.hint`);
    }
    assert.deepEqual(missing, []);
  });

  test('every message the server can send has words in both languages', async () => {
    const { DICTS, server } = await loaded;
    assert.deepEqual(server.filter(k => !inBoth(DICTS, k)), []);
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

  return loaded;
}

module.exports = { read, load, platform, game, usedKeys, dynamicPrefixes, settings, emittedTypes, problems, gameTests, LANGS };
