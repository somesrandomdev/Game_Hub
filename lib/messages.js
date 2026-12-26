'use strict';

// Server-side messages are sent as { code, params } so each client can show them in
// its own language. The English text here is the fallback (and what tests/logs see).
// The platform's own messages live here; each game adds its own with addMessages().

const ERRORS = {
  needTwoPlayers: 'Need at least 2 players',
  needTwoBot: 'Need at least 2 players — add a bot!',
  tooManyPlayers: p => `This game takes at most ${p.max} players`,
  roundNotOver: 'The round is not over',
  notInGame: 'You are not in this game',
  notYourTurn: 'Not your turn',
  hostOnly: 'Only the host can do that',
  paused: 'The game is paused',
  gameOver: 'The game is over',
  noGame: 'No game in progress',
  rulesBetweenGames: 'Change rules between games',
  roomFull: 'The room is full',
  roomFullMax: p => `That room is full (${p.max || 10} players max)`,
  tooManyRooms: 'The server has too many rooms open right now, try again later',
  tooManyOwnRooms: p => `You already have ${p.max} rooms open. Leave one first (empty rooms close by themselves after a few minutes)`,
  noSuchPlayer: 'No such player',
  useLeave: 'Use Leave instead',
  gameRunning: 'A game is already running',
  unknownReaction: 'Unknown reaction',
  unknownAction: 'Unknown action',
  unknownGame: 'Unknown game',
  wrongGame: p => `That room is playing ${p.game}`,
  requestTooLarge: 'Request too large',
  badJson: 'Bad JSON',
  unsupportedMediaType: 'Send JSON',
  roomNotFound: p => `No room called ${p.code || '(empty)'}`,
  memberNotFound: 'Room or player not found',
  sessionExpired: 'Session expired',
  notFound: 'Not found',
  methodNotAllowed: 'Method not allowed',
  serverError: 'Server error',

  // ---------- who may join ----------
  needPin: 'This room needs its 4-digit PIN',
  badPin: 'Wrong PIN',
  pinLocked: p => `Too many wrong codes: try again in ${p.minutes} minutes`,
  pinDead: 'Too many wrong codes: this one is locked until the host sets a new one',
  badPrivacy: 'Unknown privacy setting',
  tooManyRequests: 'Too many people are already waiting to join',
  noSuchRequest: 'That request is already answered',
  askCooldown: 'The host turned you down: wait a moment before asking again',
  kicked: 'The host removed you from this room',
  voiceFirst: 'Join the voice chat first',
  voiceFull: p => `Voice chat is full (${p.max} players max)`,

  // ---------- abuse ----------
  rateLimited: 'Too many requests: slow down a little',
  tooManyConnections: 'Too many open connections',
  badHost: 'This address is not allowed: open the game at one of the addresses the server shows',
};

const SYSTEM = {
  created: p => `${p.name} created the room`,
  joined: p => `${p.name} joined${p.waiting ? ' — they join in at the next game' : ''}`,
  botJoined: p => `${p.name} 🤖 joined${p.waiting ? ' (next game)' : ''}`,
  removed: p => `${p.name} was removed`,
  left: p => `${p.name} left`,
  connected: p => `${p.name} connected`,
  newHost: p => `${p.name} is now the host`,
  pinDead: () => "Too many wrong codes were tried: the room's code is locked. Set a new one.",
  lobby: () => 'Back to the lobby',
  paused: p => `${p.name} paused the game`,
  resumed: p => `${p.name} resumed the game`,
};

const PLATFORM_ERRORS = { ...ERRORS };
const PLATFORM_SYSTEM = { ...SYSTEM };

// Games register their own codes. Codes are global, so games must not reuse one
// with a different meaning.
function addMessages({ errors = {}, system = {} } = {}) {
  Object.assign(ERRORS, errors);
  Object.assign(SYSTEM, system);
}

function render(table, code, params = {}) {
  const m = table[code];
  if (m === undefined) return code;
  return typeof m === 'function' ? m(params) : m;
}

class GameError extends Error {
  // status: the HTTP status to answer with (400 unless said otherwise)
  constructor(code, params = {}, status = 400) {
    super(render(ERRORS, code, params));
    this.code = code;
    this.params = params;
    this.status = status;
  }
}

const errorText = (code, params) => render(ERRORS, code, params);
const systemText = (code, params) => render(SYSTEM, code, params);

module.exports = { GameError, errorText, systemText, addMessages, PLATFORM_ERRORS, PLATFORM_SYSTEM };
