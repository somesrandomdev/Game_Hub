'use strict';

// 3 Pions (Three Men's Morris) as a game of the hub server.

const { Morpion3Game, GameError, DEFAULT_SETTINGS, sanitizeSettings } = require('./game');
const { act } = require('./ai');
require('./messages');

const AWAY_GRACE_MS = 10000;

function autoAct(room, pid) {
  const g = room.game;
  if (!g || g.phase !== 'play' || g.current !== pid) return;
  try { act(g, pid); } catch (err) {
    if (!(err instanceof GameError)) console.error(`[room ${room.code}] morpion3 bot`, err);
  }
  room.broadcast();
}

module.exports = {
  id: 'morpion3',
  name: '3 Pions',
  minPlayers: 2,
  maxPlayers: 2,
  defaults: DEFAULT_SETTINGS,
  sanitizeSettings,
  create: (ids, settings) => new Morpion3Game(ids, settings),
  shiftClock(g, ms) {
    if (g.turnStartedAt) g.turnStartedAt += ms;
  },
  startMessage: settings => ({ code: 'morpionOn', params: { target: settings.target } }),

  action(room, m, body) {
    const g = room.game;
    if (!g) throw new GameError('noGame');
    switch (body.action) {
      case 'place': g.place(m.id, body.to); return true;
      case 'move': g.move(m.id, body.from, body.to); return true;
      default: throw new GameError('unknownAction');
    }
  },

  schedule(room, { plan, at, scale = 1 }) {
    const g = room.game;
    if (g.phase !== 'play') return;
    const cur = g.current;
    const mm = room.members.get(cur);
    const key = `turn:${g.id}:${g.round}:${g.seq}`;
    if (!mm || mm.isBot) {
      at(plan(key, () => Date.now() + (650 + Math.random() * 450) * scale), () => autoAct(room, cur));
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
