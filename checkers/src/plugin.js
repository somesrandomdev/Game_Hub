'use strict';

// Checkers / International Draughts as a game of the hub server.

const { CheckersGame, GameError, DEFAULT_SETTINGS, sanitizeSettings } = require('./game');
const { act } = require('./ai');
require('./messages');

const AWAY_GRACE_MS = 10000;

function autoAct(room, pid) {
  const g = room.game;
  if (!g || g.phase !== 'play' || g.current !== pid) return;
  try { act(g, pid); } catch (err) {
    if (!(err instanceof GameError)) console.error(`[room ${room.code}] checkers bot`, err);
  }
  room.broadcast();
}

module.exports = {
  id: 'checkers',
  name: 'Les Dames',
  minPlayers: 2,
  maxPlayers: 2,
  defaults: DEFAULT_SETTINGS,
  sanitizeSettings,
  create: (ids, settings) => new CheckersGame(ids, settings),
  shiftClock(g, ms) {
    if (g.turnStartedAt) g.turnStartedAt += ms;
  },
  startMessage: settings => ({ code: 'checkersOn', params: { variant: settings.variant } }),

  action(room, m, body) {
    const g = room.game;
    if (!g) throw new GameError('noGame');
    switch (body.action) {
      case 'move': g.move(m.id, body.fromR, body.fromC, body.toR, body.toC); return true;
      case 'resign': g.resign(m.id); return true;
      default: throw new GameError('unknownAction');
    }
  },

  schedule(room, { plan, at, scale = 1 }) {
    const g = room.game;
    if (g.phase !== 'play') return;
    const cur = g.current;
    const mm = room.members.get(cur);
    const key = `turn:${g.id}:${g.round}:${g.seq}`;
    const delay = g.chain ? 480 : 700 + Math.random() * 500;
    if (!mm || mm.isBot) {
      at(plan(key, () => Date.now() + delay * scale), () => autoAct(room, cur));
    } else if (!mm.connected || mm.autoplay) {
      at(plan(`${key}:away`, () => Math.max(Date.now() + 1000 * scale, (mm.disconnectedAt || 0) + AWAY_GRACE_MS * scale)), () => autoAct(room, cur));
    } else if (g.settings.turnTimer > 0) {
      at(g.turnStartedAt + g.settings.turnTimer * 1000, () => {
        g.emit('timeout', { player: cur });
        autoAct(room, cur);
      });
    }
  },
};
