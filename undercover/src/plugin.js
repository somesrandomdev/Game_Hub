'use strict';

// Undercover as a game of the hub server.

const { UndercoverGame, GameError, DEFAULT_SETTINGS, sanitizeSettings } = require('./game');
const { act } = require('./ai');
require('./messages');

const AWAY_GRACE_MS = 10000;
const REVEAL_MS = 6000;

function armReveal(room, scale) {
  const g = room.game;
  if (!g || !g.lastVotes) return false;
  const sig = `${g.id}:${g.round}:${g.lastVotes.id}`;
  if (room._ucRevealSig === sig) return false;
  room._ucRevealSig = sig;
  const sc = scale ?? room._ucScale ?? 1;
  const dur = Math.round(REVEAL_MS * sc);
  g.revealUntil = Date.now() + dur;
  // Delay the next stage's turn clock so players aren't penalized while reading who voted for whom
  g.turnStartedAt = g.revealUntil;
  return true;
}

function autoAct(room, pid, scale = 1) {
  const g = room.game;
  if (!g || g.phase !== 'play') return;
  try { act(g, pid); } catch (err) {
    if (!(err instanceof GameError)) console.error(`[room ${room.code}] undercover bot`, err);
  }
  armReveal(room, scale);
  room.broadcast();
}

module.exports = {
  id: 'undercover',
  name: 'Undercover',
  minPlayers: 3,
  maxPlayers: 16,
  defaults: DEFAULT_SETTINGS,
  sanitizeSettings,
  create: (ids, settings) => new UndercoverGame(ids, settings),
  shiftClock(g, ms) {
    if (g.turnStartedAt) g.turnStartedAt += ms;
    if (g.revealUntil) g.revealUntil += ms;
  },
  startMessage: () => ({ code: 'undercoverOn', params: {} }),

  action(room, m, body) {
    const g = room.game;
    if (!g) throw new GameError('noGame');
    switch (body.action) {
      case 'clue': g.submitClue(m.id, body.text); return true;
      case 'vote':
        g.vote(m.id, body.target);
        armReveal(room);
        return true;
      case 'guess': g.guessWord(m.id, body.guess); return true;
      case 'skipReveal':
        if (!g.revealUntil) return false;
        g.revealUntil = 0;
        g.touch();
        return true;
      default: throw new GameError('unknownAction');
    }
  },

  schedule(room, { plan, at, scale = 1 }) {
    room._ucScale = scale;
    const g = room.game;
    // Catch any vote resolution that happened before schedule ran
    armReveal(room, scale);

    // Pause bots & timers during the brief Among Us-style vote reveal so everyone sees who voted for whom
    if (g.revealUntil && Date.now() < g.revealUntil) {
      at(g.revealUntil, () => {
        if (!room.game || room.game !== g) return;
        g.revealUntil = 0;
        g.touch();
        room.broadcast();
      });
      return;
    }

    if (g.phase !== 'play') return;
    const away = mm => mm && !mm.isBot && (!mm.connected || mm.autoplay);

    if (g.stage === 'describe') {
      const pid = g.currentSpeaker;
      const mm = room.members.get(pid);
      const key = `clue:${g.id}:${g.round}:${g.cycle}:${g.speakerIdx}`;
      if (!mm || mm.isBot) {
        at(plan(key, () => Date.now() + (900 + Math.random() * 800) * scale), () => autoAct(room, pid, scale));
      } else if (away(mm)) {
        at(plan(`${key}:away`, () => Math.max(Date.now() + 1200 * scale, (mm.disconnectedAt || 0) + AWAY_GRACE_MS * scale)), () => autoAct(room, pid, scale));
      } else if (g.settings.turnTimer > 0) {
        at(g.turnStartedAt + g.settings.turnTimer * 1000, () => {
          g.emit('timeout', { player: pid });
          autoAct(room, pid, scale);
        });
      }
      return;
    }

    if (g.stage === 'vote') {
      const roundKey = `vote:${g.id}:${g.round}:${g.cycle}:${g.runoff ? 'r' : 'm'}`;
      for (const pid of g.alive) {
        if (pid in g.votes) continue;
        const mm = room.members.get(pid);
        if (!mm || mm.isBot) {
          at(plan(`${roundKey}:${pid}`, () => Date.now() + (1100 + Math.random() * 1400) * scale), () => autoAct(room, pid, scale));
        } else if (away(mm)) {
          at(plan(`${roundKey}:away:${pid}`, () => Math.max(Date.now() + 1500 * scale, (mm.disconnectedAt || 0) + AWAY_GRACE_MS * scale)), () => autoAct(room, pid, scale));
        }
      }
      if (g.settings.turnTimer > 0) {
        at(g.turnStartedAt + g.settings.turnTimer * 1000, () => {
          if (g.forceVoteTimeout()) {
            armReveal(room, scale);
            room.broadcast();
          }
        });
      }
      return;
    }

    if (g.stage === 'whiteGuess') {
      const pid = g.whiteCandidate;
      const mm = room.members.get(pid);
      const key = `white:${g.id}:${g.round}:${pid}`;
      if (!mm || mm.isBot) {
        at(plan(key, () => Date.now() + (1400 + Math.random() * 1000) * scale), () => autoAct(room, pid, scale));
      } else if (away(mm)) {
        at(plan(`${key}:away`, () => Math.max(Date.now() + 1500 * scale, (mm.disconnectedAt || 0) + AWAY_GRACE_MS * scale)), () => {
          if (g.skipWhiteGuess()) room.broadcast();
        });
      } else if (g.settings.turnTimer > 0) {
        at(g.turnStartedAt + g.settings.turnTimer * 1000, () => {
          if (g.skipWhiteGuess()) room.broadcast();
        });
      }
    }
  },
};
