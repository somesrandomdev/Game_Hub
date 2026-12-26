'use strict';

// Bot / autopilot for Undercover: gives believable bilingual category clues from the word bank,
// votes cleanly (respecting runoffs), and attempts plausible Mr. White guesses.

const { PAIRS } = require('./words');

const GENERIC_CLUES = [
  { en: 'Classic', fr: 'Classique' },
  { en: 'Everyday', fr: 'Quotidien' },
  { en: 'Popular', fr: 'Populaire' },
  { en: 'Familiar', fr: 'Familier' },
  { en: 'Well-known', fr: 'Très connu' },
  { en: 'Common', fr: 'Courant' },
  { en: 'Useful', fr: 'Utile' },
  { en: 'Iconic', fr: 'Incontournable' },
];

function pairClues(pair) {
  const n = Math.min(pair.clues.en.length, pair.clues.fr.length);
  const out = [];
  for (let i = 0; i < n; i++) out.push({ en: pair.clues.en[i], fr: pair.clues.fr[i] });
  return out;
}

function pickClue(game, pid) {
  const used = new Set();
  for (const list of Object.values(game.clues)) {
    for (const c of list) {
      if (c.text) used.add(c.text.toLowerCase());
      if (c.i18n?.en) used.add(c.i18n.en.toLowerCase());
      if (c.i18n?.fr) used.add(c.i18n.fr.toLowerCase());
    }
  }
  const role = game.roles[pid];
  const themed = pairClues(game.pair);
  const pool = role === 'mrWhite'
    ? [...GENERIC_CLUES, ...themed.slice(0, 1)]
    : [...themed, ...GENERIC_CLUES];
  const fresh = pool.filter(c => !used.has(c.en.toLowerCase()) && !used.has(c.fr.toLowerCase()));
  const list = fresh.length ? fresh : GENERIC_CLUES;
  return list[Math.floor(Math.random() * list.length)];
}

function pickVote(game, pid) {
  const pool = (game.runoff || game.alive).filter(id => id !== pid);
  if (!pool.length) return null;
  const role = game.roles[pid];
  // Impostors try not to vote out fellow Undercovers if they can avoid it (while Civilians pick fairly)
  const preferred = role === 'undercover' ? pool.filter(id => game.roles[id] !== 'undercover') : pool;
  const choices = preferred.length ? preferred : pool;
  return choices[Math.floor(Math.random() * choices.length)];
}

function pickWhiteGuess(game) {
  // 25% chance a bot Mr. White deduces the right word, otherwise guesses the Undercover word or a random word
  if (Math.random() < 0.25) return game.pair.civilian.en;
  if (Math.random() < 0.5) return game.pair.undercover.en;
  return PAIRS[Math.floor(Math.random() * PAIRS.length)][0];
}

function act(game, pid) {
  if (game.phase !== 'play') return false;
  if (game.stage === 'describe' && game.currentSpeaker === pid) {
    const clue = pickClue(game, pid);
    game.submitClue(pid, clue.en, clue);
    return true;
  }
  if (game.stage === 'vote' && game.alive.includes(pid) && !(pid in game.votes)) {
    const target = pickVote(game, pid);
    if (target) { game.vote(pid, target); return true; }
  }
  if (game.stage === 'whiteGuess' && game.whiteCandidate === pid) {
    game.guessWord(pid, pickWhiteGuess(game));
    return true;
  }
  return false;
}

module.exports = { act, pickClue, pickVote, pickWhiteGuess };
