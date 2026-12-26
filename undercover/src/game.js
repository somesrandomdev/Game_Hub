'use strict';

// Pure Undercover party-deduction rules engine (no I/O, no timers).
// Official Undercover rules:
// - 3 to 16 players. Roles: Civilians (majority, same word), Undercover (similar word, DOES NOT
//   know they are Undercover), Mr. White (no word, knows they are Mr. White).
// - Round cycle:
//   1. describe: players give a clue in turn order (Mr. White NEVER goes first in cycle 1).
//      Cannot say their own secret word.
//   2. vote: alive players vote to eliminate a suspect. Tie -> runoff revote among tied suspects;
//      second tie -> no elimination, next clue cycle.
//   3. whiteGuess: if Mr. White is eliminated, they get 1 chance to guess the Civilians' word.
//      Correct guess -> Mr. White wins immediately (+6 pts)!
// - Victory:
//   - Civilians win (+2 pts each) when all Undercovers & Mr. Whites are eliminated.
//   - Impostors win when aliveCivilians <= 1 (surviving Undercovers +10 pts, surviving Mr. White +6/+10 pts).

const { GameError } = require('./messages');
const { pickPair, normWord, wordsMatch } = require('./words');

const DEFAULT_SETTINGS = Object.freeze({
  undercovers: 0,  // 0 = Auto by player count, 1, 2, 3
  mrWhite: -1,     // -1 = Auto (0 for 3-4p, 1 for 5+p), 0 = Off, 1, 2
  target: 10,      // 0 = 1 round, or target score (6, 10, 15, 20)
  turnTimer: 45,   // seconds per clue / vote / guess (0 = off)
});

const OPTIONS = {
  undercovers: [0, 1, 2, 3],
  mrWhite: [-1, 0, 1, 2],
  target: [0, 6, 10, 15, 20],
  turnTimer: [0, 30, 45, 60],
};

function sanitizeSettings(raw = {}, base = DEFAULT_SETTINGS) {
  const out = { ...DEFAULT_SETTINGS, ...base };
  if (!raw || typeof raw !== 'object') return out;
  for (const key of Object.keys(DEFAULT_SETTINGS)) {
    if (!(key in raw)) continue;
    const v = Number(raw[key]);
    if (OPTIONS[key].includes(v)) out[key] = v;
  }
  return out;
}

function shuffle(arr, rng = Math.random) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// Compute safe official role counts for `n` players so Civilians always hold a strict majority.
function roleCounts(n, settings) {
  let uc = settings.undercovers > 0 ? settings.undercovers : (n >= 11 ? 3 : n >= 8 ? 2 : 1);
  let mw = settings.mrWhite >= 0 ? settings.mrWhite : (n >= 5 ? 1 : 0);
  const maxImp = Math.max(1, Math.floor((n - 1) / 2));
  while (uc + mw > maxImp) {
    if (mw > 0 && (uc > 0 || mw > 1)) mw--;
    else if (uc > 1) uc--;
    else break;
  }
  if (uc === 0 && mw === 0) uc = 1;
  return { undercovers: uc, mrWhite: mw, civilians: n - uc - mw };
}

class UndercoverGame {
  constructor(playerIds, settings = {}, { rng = Math.random, now = Date.now } = {}) {
    if (!Array.isArray(playerIds) || playerIds.length < 3) throw new GameError('needThreePlayers');
    this.rng = rng;
    this.now = now;
    this.id = Math.floor(rng() * 1e9).toString(36) + now().toString(36);
    this.settings = sanitizeSettings(settings);
    this.players = [...playerIds];
    this.scores = Object.fromEntries(this.players.map(id => [id, 0]));
    this.usedPairs = new Set();
    this.round = 0;
    this.events = [];
    this.seq = 0;
    this.winner = null;
    this.roundResult = null;
    this.startRound();
  }

  get alive() { return this.players.filter(id => !this.eliminated.includes(id)); }
  get currentSpeaker() { return this.stage === 'describe' ? this.order[this.speakerIdx] || null : null; }

  emit(type, data = {}) {
    this.events.push({ seq: ++this.seq, type, ...data });
    if (this.events.length > 80) this.events.shift();
  }

  touch() { this.turnStartedAt = this.now(); }

  startRound() {
    this.round++;
    this.phase = 'play';
    this.stage = 'describe'; // describe | vote | whiteGuess
    this.cycle = 1;
    this.roundResult = null;
    this.eliminated = [];
    this.pair = pickPair(this.usedPairs, this.rng);

    const counts = roleCounts(this.players.length, this.settings);
    this.counts = counts;
    const bag = [
      ...Array(counts.undercovers).fill('undercover'),
      ...Array(counts.mrWhite).fill('mrWhite'),
      ...Array(counts.civilians).fill('civilian'),
    ];
    shuffle(bag, this.rng);
    this.roles = Object.fromEntries(this.players.map((id, i) => [id, bag[i]]));

    this.clues = Object.fromEntries(this.players.map(id => [id, []])); // pid -> [{ cycle, text }]
    this.votes = {};        // voterPid -> targetPid
    this.voteSeq = 0;       // increments each time a vote resolves
    this.lastVotes = null;  // revealed tally + outcome from last vote
    this.voteHistory = [];  // every resolved vote this round
    this.revealUntil = 0;   // set by live scheduler so players see who voted for whom
    this.runoff = null;     // null or [pid, ...] when tied
    this.whiteCandidate = null;

    this.startCycle(true);
    this.emit('roundStart', { round: this.round, undercovers: counts.undercovers, mrWhite: counts.mrWhite });
  }

  startCycle(firstCycle = false) {
    this.stage = 'describe';
    this.votes = {};
    this.runoff = null;
    const order = shuffle([...this.alive], this.rng);
    // Official rule: Mr. White NEVER starts first in cycle 1!
    if (firstCycle && this.roles[order[0]] === 'mrWhite') {
      const swapIdx = order.findIndex(id => this.roles[id] !== 'mrWhite');
      if (swapIdx > 0) [order[0], order[swapIdx]] = [order[swapIdx], order[0]];
    }
    this.order = order;
    this.speakerIdx = 0;
    this.touch();
  }

  nextRound() {
    if (this.phase !== 'roundOver') throw new GameError('roundNotOver');
    if (this.players.length < 3) throw new GameError('needThreePlayers');
    this.startRound();
  }

  secretWordFor(pid) {
    const role = this.roles[pid];
    if (role === 'civilian') return this.pair.civilian;
    if (role === 'undercover') return this.pair.undercover;
    return null;
  }

  submitClue(pid, rawText, localized = null) {
    if (this.phase !== 'play') throw new GameError('ucRoundOver');
    if (this.stage !== 'describe') throw new GameError('notCluePhase');
    if (!this.players.includes(pid)) throw new GameError('notInGame');
    if (this.eliminated.includes(pid)) throw new GameError('eliminated');
    if (this.currentSpeaker !== pid) throw new GameError('notYourTurn');

    const text = String(rawText || '').replace(/\s+/g, ' ').trim().slice(0, 40);
    if (!text) throw new GameError('emptyClue');

    // Players cannot blurt out their own secret word
    const word = this.secretWordFor(pid);
    if (word) {
      const clean = normWord(text);
      for (const w of [word.en, word.fr]) {
        const nw = normWord(w);
        if (nw && (clean === nw || clean.split(' ').includes(nw))) {
          throw new GameError('wordForbidden');
        }
      }
    }

    const i18n = localized && typeof localized === 'object' && localized.en && localized.fr
      ? { en: String(localized.en).slice(0, 40), fr: String(localized.fr).slice(0, 40) }
      : null;
    this.clues[pid].push({ cycle: this.cycle, text, ...(i18n ? { i18n } : {}) });
    this.emit('clue', { player: pid, cycle: this.cycle, text, ...(i18n ? { i18n } : {}) });
    this.speakerIdx++;
    if (this.speakerIdx >= this.order.length) {
      this.stage = 'vote';
      this.votes = {};
      this.runoff = null;
      this.touch();
      this.emit('voteOpen', { cycle: this.cycle, runoff: false });
    } else {
      this.touch();
    }
  }

  vote(pid, target) {
    if (this.phase !== 'play') throw new GameError('ucRoundOver');
    if (this.stage !== 'vote') throw new GameError('notVotePhase');
    if (!this.players.includes(pid)) throw new GameError('notInGame');
    if (this.eliminated.includes(pid)) throw new GameError('eliminated');
    if (target === pid) throw new GameError('cantVoteSelf');
    if (!this.alive.includes(target)) throw new GameError('badTarget');
    if (this.runoff && !this.runoff.includes(target)) throw new GameError('notInRunoff');

    this.votes[pid] = target;
    // Wait until every alive player has voted
    if (this.alive.every(id => id in this.votes)) {
      this.resolveVote();
    }
  }

  // Called by timer if some players haven't voted when the clock expires
  forceVoteTimeout() {
    if (this.phase !== 'play' || this.stage !== 'vote') return false;
    const pool = this.runoff || this.alive;
    for (const id of this.alive) {
      if (id in this.votes) continue;
      const choices = pool.filter(x => x !== id);
      if (choices.length) this.votes[id] = choices[Math.floor(this.rng() * choices.length)];
    }
    this.resolveVote();
    return true;
  }

  resolveVote() {
    const tally = {};
    for (const [voter, target] of Object.entries(this.votes)) {
      if (!this.alive.includes(voter) || !this.alive.includes(target)) continue;
      tally[target] = (tally[target] || 0) + 1;
    }
    const entries = Object.entries(tally).sort((a, b) => b[1] - a[1]);
    this.lastVotes = { cycle: this.cycle, votes: { ...this.votes }, tally };

    if (!entries.length) {
      this.cycle++;
      this.startCycle(false);
      return;
    }

    const max = entries[0][1];
    const top = entries.filter(([, c]) => c === max).map(([id]) => id);

    if (top.length > 1) {
      if (!this.runoff) {
        // Official tie-breaker: revote among tied suspects only
        const record = {
          id: ++this.voteSeq,
          cycle: this.cycle,
          votes: { ...this.votes },
          tally,
          outcome: 'runoff',
          eliminated: null,
          role: null,
          tied: [...top],
          votesCount: max,
        };
        this.lastVotes = record;
        this.voteHistory.push(record);
        this.runoff = top;
        this.votes = {};
        this.touch();
        this.emit('tie', { suspects: top, runoff: true });
        return;
      }
      // Second tie: no elimination this cycle
      const record = {
        id: ++this.voteSeq,
        cycle: this.cycle,
        votes: { ...this.votes },
        tally,
        outcome: 'tieSkip',
        eliminated: null,
        role: null,
        tied: [...top],
        votesCount: max,
      };
      this.lastVotes = record;
      this.voteHistory.push(record);
      this.emit('tie', { suspects: top, runoff: false });
      this.cycle++;
      this.startCycle(false);
      return;
    }

    const out = top[0];
    const role = this.roles[out];
    const record = {
      id: ++this.voteSeq,
      cycle: this.cycle,
      votes: { ...this.votes },
      tally,
      outcome: 'eliminated',
      eliminated: out,
      role,
      tied: null,
      votesCount: max,
    };
    this.lastVotes = record;
    this.voteHistory.push(record);
    this.eliminated.push(out);
    this.emit('eliminated', { player: out, role, votes: max });

    // Official rule: Mr. White gets one last chance to guess the Civilians' word!
    if (role === 'mrWhite') {
      this.stage = 'whiteGuess';
      this.whiteCandidate = out;
      this.touch();
      return;
    }

    this.checkWinOrContinue();
  }

  guessWord(pid, rawGuess) {
    if (this.phase !== 'play') throw new GameError('ucRoundOver');
    if (this.stage !== 'whiteGuess' || pid !== this.whiteCandidate) throw new GameError('notWhiteGuess');
    const guess = String(rawGuess || '').replace(/\s+/g, ' ').trim().slice(0, 40);
    if (!guess) throw new GameError('emptyGuess');

    const ok = wordsMatch(guess, this.pair.civilian.en) || wordsMatch(guess, this.pair.civilian.fr);
    this.whiteCandidate = null;
    this.emit('whiteGuess', { player: pid, guess, ok });

    if (ok) {
      this.endRound('mrWhite', [pid], { [pid]: 6 }, 'whiteGuessed');
      return;
    }
    this.checkWinOrContinue();
  }

  skipWhiteGuess() {
    if (this.phase !== 'play' || this.stage !== 'whiteGuess') return false;
    const pid = this.whiteCandidate;
    this.whiteCandidate = null;
    this.emit('whiteGuess', { player: pid, guess: '', ok: false });
    this.checkWinOrContinue();
    return true;
  }

  checkWinOrContinue() {
    const alive = this.alive;
    const aliveCiv = alive.filter(id => this.roles[id] === 'civilian');
    const aliveUc = alive.filter(id => this.roles[id] === 'undercover');
    const aliveMw = alive.filter(id => this.roles[id] === 'mrWhite');

    if (aliveUc.length === 0 && aliveMw.length === 0) {
      const civs = this.players.filter(id => this.roles[id] === 'civilian');
      const awarded = Object.fromEntries(civs.map(id => [id, 2]));
      this.endRound('civilians', civs, awarded, 'impostorsOut');
      return;
    }

    // Official survival victory: only 1 Civilian remains alongside surviving impostor(s)
    if (aliveCiv.length <= 1) {
      const awarded = {};
      for (const id of aliveUc) awarded[id] = 10;
      for (const id of aliveMw) awarded[id] = aliveUc.length ? 6 : 10;
      const winners = [...aliveUc, ...aliveMw];
      const side = aliveUc.length && aliveMw.length ? 'impostors' : aliveUc.length ? 'undercover' : 'mrWhite';
      this.endRound(side, winners, awarded, 'survived');
      return;
    }

    this.cycle++;
    this.startCycle(false);
  }

  endRound(winningSide, winners, awarded, reason) {
    for (const [id, pts] of Object.entries(awarded)) {
      if (id in this.scores) this.scores[id] += pts;
    }
    const target = this.settings.target;
    const maxScore = Math.max(0, ...Object.values(this.scores));
    const gameOver = target === 0 || maxScore >= target;
    this.phase = gameOver ? 'gameOver' : 'roundOver';
    this.stage = 'over';
    const ranked = [...this.players].sort((a, b) => (this.scores[b] || 0) - (this.scores[a] || 0));
    this.winner = gameOver ? ranked[0] : null;
    this.roundResult = {
      winningSide,
      winners,
      awarded,
      reason,
      roles: { ...this.roles },
      words: { civilian: this.pair.civilian, undercover: this.pair.undercover },
      scores: { ...this.scores },
      voteHistory: this.voteHistory,
      gameOver,
    };
    this.emit('roundOver', { winningSide, reason, gameOver });
  }

  addPlayer(pid) {
    if (this.phase === 'play') throw new GameError('ucWaitRound');
    if (this.players.includes(pid)) return;
    this.players.push(pid);
    this.scores[pid] = 0;
  }

  removePlayer(pid) {
    if (!this.players.includes(pid)) return;
    this.players = this.players.filter(id => id !== pid);
    delete this.scores[pid];
    if (!this.eliminated.includes(pid)) this.eliminated.push(pid);
    delete this.votes[pid];
    this.emit('leave', { player: pid });

    if (this.players.length < 3 && this.phase !== 'gameOver') {
      this.phase = 'gameOver';
      this.stage = 'over';
      this.winner = this.players[0] || null;
      this.roundResult = null;
      return;
    }
    if (this.phase !== 'play') return;

    if (this.stage === 'whiteGuess' && this.whiteCandidate === pid) {
      this.whiteCandidate = null;
      this.checkWinOrContinue();
      return;
    }
    if (this.stage === 'describe') {
      this.order = this.order.filter(id => id !== pid);
      if (this.speakerIdx >= this.order.length) {
        this.stage = 'vote';
        this.votes = {};
        this.touch();
      }
      this.checkWinOrContinueIfEnded();
    } else if (this.stage === 'vote') {
      if (this.runoff) this.runoff = this.runoff.filter(id => id !== pid);
      if (this.runoff && this.runoff.length < 2) this.runoff = null;
      this.checkWinOrContinueIfEnded();
      if (this.phase === 'play' && this.stage === 'vote' && this.alive.every(id => id in this.votes)) {
        this.resolveVote();
      }
    }
  }

  checkWinOrContinueIfEnded() {
    const alive = this.alive;
    const aliveCiv = alive.filter(id => this.roles[id] === 'civilian');
    const aliveImp = alive.filter(id => this.roles[id] !== 'civilian');
    if (aliveImp.length === 0 || aliveCiv.length <= 1) this.checkWinOrContinue();
  }

  view(pid) {
    const inGame = this.players.includes(pid);
    const alive = inGame && !this.eliminated.includes(pid);
    const over = this.phase !== 'play';
    const role = this.roles[pid];
    const myWord = inGame ? this.secretWordFor(pid) : null;

    return {
      id: this.id,
      phase: this.phase,
      stage: this.stage,
      round: this.round,
      cycle: this.cycle,
      counts: this.counts,
      inGame,
      alive,
      // Official rule: Undercover does NOT see their role! Only Mr. White knows they have no word.
      myWord,
      isMrWhite: inGame && role === 'mrWhite',
      order: this.order,
      currentSpeaker: this.currentSpeaker,
      canClue: this.phase === 'play' && this.stage === 'describe' && this.currentSpeaker === pid,
      canVote: this.phase === 'play' && this.stage === 'vote' && alive,
      myVote: this.votes[pid] || null,
      votedCount: Object.keys(this.votes).length,
      aliveCount: this.alive.length,
      votedIds: Object.keys(this.votes),
      runoff: this.runoff,
      lastVotes: this.lastVotes,
      voteHistory: this.voteHistory,
      revealUntil: this.revealUntil || 0,
      whiteCandidate: this.whiteCandidate,
      canWhiteGuess: this.phase === 'play' && this.stage === 'whiteGuess' && this.whiteCandidate === pid,
      players: this.players.map(id => ({
        id,
        score: this.scores[id] || 0,
        eliminated: this.eliminated.includes(id),
        // Only reveal roles of eliminated players, or everyone once the round ends
        role: (over || this.eliminated.includes(id)) ? this.roles[id] : null,
        clues: this.clues[id] || [],
        voted: id in this.votes,
      })),
      settings: this.settings,
      turnStartedAt: this.turnStartedAt,
      roundResult: this.roundResult,
      winner: this.winner,
      events: this.events,
    };
  }
}

module.exports = { UndercoverGame, GameError, DEFAULT_SETTINGS, OPTIONS, sanitizeSettings, roleCounts };
