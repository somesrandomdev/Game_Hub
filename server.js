'use strict';

// Zero-dependency game hub: static files + JSON API + Server-Sent Events.
// Rooms, chat, voice setup, seats and reconnects live here; each game
// (<id>/src/plugin.js) brings its rules engine, its moves and its bots' timing.
// Run: node server.js [port] [--online]
// --online also opens a public https link (Cloudflare quick tunnel) for friends elsewhere.

const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const zlib = require('zlib');
const { spawn } = require('child_process');
const { GameError, errorText, systemText } = require('./lib/messages');
const { startTunnel } = require('./lib/tunnel');
const { RateLimiter, clientIp, sameSecret, hostName } = require('./lib/guard');

// No prototype: a game called "__proto__", "constructor" or "toString" must be no game at all
const GAMES = Object.assign(Object.create(null), Object.fromEntries([
  require('./uno/src/plugin'),
  require('./monopoly/src/plugin'),
  require('./ludo/src/plugin'),
  require('./checkers/src/plugin'),
  require('./morpion3/src/plugin'),
  require('./undercover/src/plugin'),
].map(g => [g.id, g])));

// URL prefix -> folder. The hub page is at /, each game's client at /<id>/.
const STATIC = [
  ['/shared/', path.join(__dirname, 'shared')],
  ...Object.keys(GAMES).map(id => [`/${id}/`, path.join(__dirname, id, 'public')]),
  ['/', path.join(__dirname, 'hub')],
];
const ARGS = process.argv.slice(2);
const START_PORT = Number(ARGS.find(a => /^\d+$/.test(a)) || process.env.PORT || 3000);
const ONLINE = ARGS.includes('--online');
const OPEN_BROWSER = ARGS.includes('--open');
const ALLOW_ANY_HOST = ARGS.includes('--allow-any-host') || process.env.ALLOW_ANY_HOST === '1';
const MAX_ROOMS = 300;           // online, anyone with the link can create rooms
const ROOMS_PER_DEVICE = 4;      // rooms one browser may hold open at once
const ROOMS_PER_IP = 60;
const ROOM_IDLE_MS = 30 * 60e3;  // rooms with nobody connected are cleaned up
const ROOM_UNVISITED_MS = 90e3;  // unless nobody ever opened them: those go sooner
const KICK_BLOCK_MS = 10 * 60e3; // how long a kick keeps you out of that room
const BACK_AFTER_MS = 3000;    // away at least this long before their return is news
const PIN_MAX_FAILS = 200;      // wrong codes for one code, ever: then the host sets a new one
const TURNED_AWAY_MAX = 6;      // asks turned away from one address in ten minutes, before the address waits
const MAX_REQUESTS = 8;          // people waiting for the host's yes, per room
const MAX_VOICE = 10;            // full-mesh WebRTC cap so mobile browsers stay responsive
const TIMINGS = { hold: 20e3, botScale: 1 }; // hold: waiting join poll; botScale: tests speed up bot pauses
const TICKET_MS = 20e3;          // a stream ticket lives this long, for one connection
const MAX_CLIENTS = 6000;        // streams and polls, all rooms together
const MAX_CLIENTS_PER_IP = 400;
const MAX_CLIENTS_PER_MEMBER = 8;
const PIN_RE = /^\d{4}$/;
const KEY_RE = /^[0-9a-f]{18}$/;
const PRIVACY = ['open', 'approval', 'locked'];
const BOT_NAMES = ['Botty', 'Robo', 'Chip', 'Pixel', 'Byte', 'Nova', 'Sparky', 'Gizmo', 'Zed', 'Echo', 'Bolt', 'Widget'];
// Light enough for ink text on top (4.5:1), one per seat up to 16
const AVATAR_COLORS = ['#ff6b6b', '#ffd93d', '#6bcb77', '#6fb0ff', '#c77dff', '#ff9f45', '#2ec4b6', '#f15bb5', '#b48cf2', '#00bbf9',
  '#7fd8be', '#ffb3c6', '#c5b3ff', '#ffe08a', '#9ee37d', '#8fd0ff'];
const REACTIONS = ['😂', '😡', '😎', '🔥', '👏', '😭', '🤡', '💀', '🙏', '👀'];

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
};

// Everything the browser gets back, so a stray page can't frame us, read our mic, or run
// anything that isn't one of our own files.
const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Permissions-Policy': 'camera=(), geolocation=(), payment=(), usb=()',
  'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; media-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
};

const GET_ROUTES = new Set(['stream', 'info', 'games', 'room', 'rooms']);
const POST_ROUTES = new Set(['create', 'join', 'check', 'ticket', 'poll', 'action']);
const rooms = new Map();
const tickets = new Map();       // stream ticket -> { room, member, expiresAt }
const limiter = new RateLimiter();
let openClients = 0;
const clientsPerIp = new Map();

// https://….trycloudflare.com while the online link is up. On a cloud host, the site's own
// address (PUBLIC_URL, or the one Render sets) is the invite link and LAN addresses mean nothing.
const HOSTED_URL = (process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL || '').replace(/\/+$/, '') || null;
let publicUrl = HOSTED_URL;
const randomId = (bytes = 6) => crypto.randomBytes(bytes).toString('hex');

function newRoomCode() {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  let code;
  do {
    code = Array.from({ length: 4 }, () => letters[crypto.randomInt(letters.length)]).join('');
  } while (rooms.has(code));
  return code;
}

// Control characters, and the invisible marks that can make one name (or a chat line) look
// like another: zero-width characters, right-to-left overrides, blank fillers.
const INVISIBLE = /[\u0000-\u001f\u007f-\u009f\u034f\u061c\u06dd\u115f\u17b4\u17b5\u180e\u200b-\u200f\u202a-\u202e\u2060-\u2064\u2066-\u2069\u2800\u3164\ufeff\uffa0\ufff9-\ufffb]/g;
// In a name (not in a chat line, where they belong to emoji): what changes how a character
// looks, or the flag it is part of, without adding anything a reader can see.
const NAME_INVISIBLE = /[\u00ad\u180b-\u180d\ufe00-\ufe0f\u{e0001}\u{e0020}-\u{e007f}]/gu;
const ONLY_MARKS = /^(?:\p{Mn}|\p{Me}|\p{Cf}|\s)*$/u;

// Text from a player, counted in characters (never cutting one in half).
function cleanText(raw, max) {
  return [...String(raw ?? '').normalize('NFC').replace(INVISIBLE, '').normalize('NFC').trim()].slice(0, max).join('');
}
function cleanName(raw) {
  const name = cleanText(String(raw ?? '').replace(/[<>]/g, '').replace(NAME_INVISIBLE, ''), 16);
  return name && !ONLY_MARKS.test(name) ? name : 'Player';
}
const cleanDevice = raw => (typeof raw === 'string' && /^[\w-]{8,64}$/.test(raw) ? raw : null);

function lanAddresses() {
  const out = [];
  for (const [ifname, list] of Object.entries(os.networkInterfaces())) {
    for (const a of list || []) {
      if (a.internal) continue;
      out.push({ address: a.address, iface: ifname });
    }
  }
  const isV4 = a => a.family === 'IPv4' || a.family === 4;
  const out4 = out.filter(isV4);
  // real LAN / hotspot addresses first, link-local (169.254.x) last
  const rank = ip => (ip.startsWith('169.254.') ? 2 : ip.startsWith('192.168.') || ip.startsWith('10.') || ip.startsWith('172.') ? 0 : 1);
  return out4.sort((a, b) => rank(a.address) - rank(b.address));
}

// Every name this server answers to: localhost, its own addresses, its computer name.
let ownNames = null;
function ourHosts() {
  if (ownNames) return ownNames;
  ownNames = new Set(['localhost', '127.0.0.1', '::1', '0.0.0.0', '::']);
  const pc = String(os.hostname() || '').toLowerCase();
  if (pc) {
    ownNames.add(pc);
    ownNames.add(`${pc}.local`);
  }
  for (const list of Object.values(os.networkInterfaces())) {
    for (const a of list || []) ownNames.add(a.address.toLowerCase().split('%')[0]);
  }
  setTimeout(() => { ownNames = null; }, 10e3).unref();  // Wi-Fi can change under us
  return ownNames;
}

function iceServers() {
  const list = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
  if (process.env.TURN_URL) {
    const turn = { urls: process.env.TURN_URL.split(',').map(s => s.trim()).filter(Boolean) };
    if (process.env.TURN_USER) turn.username = process.env.TURN_USER;
    if (process.env.TURN_CREDENTIAL) turn.credential = process.env.TURN_CREDENTIAL;
    if (turn.urls.length) list.push(turn);
  }
  return list;
}

// DNS rebinding: a page at evil.example can point its name at this computer, and the browser
// then lets that page read the answers. So /api only answers under our own names.
function hostAllowed(req, route) {
  if (ALLOW_ANY_HOST || route === '/api/info' || route === '/api/games') return true;
  const host = hostName(req.headers.host);
  if (HOSTED_URL) {
    // Only trust the configured public host (or loopback/own addresses) — never a raw X-Forwarded-For header
    return host === hostName(HOSTED_URL) || ourHosts().has(host);
  }
  return ourHosts().has(host) || host.endsWith('.trycloudflare.com') || (publicUrl && host === hostName(publicUrl));
}

// A local proxy (cloudflared) or a hosting platform tells us who the client really is.
const trustProxy = req => Boolean(HOSTED_URL) || /^(::ffff:)?127\.|::1$/.test(req.socket.remoteAddress || '');

// Addresses are only ever used to count things with. What is kept is a keyed hash, so no
// list of who connected is ever sitting in memory (a new key at every start).
const ADDRESS_KEY = crypto.randomBytes(16);
const pseudonym = ip => crypto.createHmac('sha256', ADDRESS_KEY).update(ip).digest('hex').slice(0, 24);

function countClient(ip, delta) {
  openClients += delta;
  const n = (clientsPerIp.get(ip) || 0) + delta;
  if (n > 0) clientsPerIp.set(ip, n);
  else clientsPerIp.delete(ip);
}

class Room {
  constructor(code, gameId = 'uno', { privacy = 'open', pin = null } = {}) {
    if (!GAMES[gameId]) throw new GameError('unknownGame');
    this.code = code;
    this.kind = GAMES[gameId];
    this.members = new Map();
    this.hostId = null;
    this.settings = { ...this.kind.defaults };
    this.game = null;
    this.paused = null;        // { by, at } while the host has the game on hold
    this.chat = [];
    this.timers = [];
    this.plans = new Map();
    this.timePlans = new Set(); // keys in `plans` that store epoch timestamps (shifted on resume)
    this.colorIdx = 0;
    this.lastActive = Date.now();
    this.createdAt = Date.now();
    this.visited = false;      // has anyone ever opened a stream for it
    this.by = null;            // keyed hash of who created it, to cap rooms per address
    // who may join: 'open' (anyone), 'locked' (the 4-digit code, or the invite link), 'approval' (the host says yes)
    this.privacy = privacy;
    this.pin = privacy === 'locked' ? pin : null;
    this.key = this.privacy === 'locked' ? randomId(9) : null;  // in the invite link: gets in without the code
    this.pinFails = [];        // when the code was got wrong (the last ten minutes)
    this.pinFailsAll = 0;      // and for this code altogether
    this.pinDead = false;      // this code was tried too often: only a new one opens the door
    this.requests = new Map(); // people waiting for the host to let them in
    this.noes = new Map();     // device (or whole address) -> { count, until }: turned away, and until when they may ask again
    this.turnedAway = new Map(); // address -> when its asks were turned away (the last ten minutes)
    this.blocked = new Map();  // device -> until when a kick counts
  }

  get maxMembers() { return this.kind.maxPlayers; }
  get humans() { return [...this.members.values()].filter(m => !m.isBot); }
  get anyoneConnected() { return this.humans.some(m => m.connected); }

  uniqueName(name) {
    const taken = new Set([...this.members.values()].map(m => m.name.toLowerCase()));
    if (!taken.has(name.toLowerCase())) return name;
    for (let i = 2; ; i++) {
      const candidate = `${[...name].slice(0, 13).join('')} ${i}`;
      if (!taken.has(candidate.toLowerCase())) return candidate;
    }
  }

  addMember({ name, isBot = false, dev = null, ip = null }) {
    const m = {
      id: randomId(4),
      token: isBot ? null : randomId(16),
      name: this.uniqueName(cleanName(name)),
      isBot,
      dev,
      ip,                 // keyed hash of their address: a kick from a room with a code covers it
      clients: new Set(),
      connected: isBot,
      disconnectedAt: isBot ? null : Date.now(),
      waiting: Boolean(this.game && this.game.phase !== 'gameOver'),
      color: AVATAR_COLORS[this.colorIdx++ % AVATAR_COLORS.length],
      joinedAt: Date.now(),
      seen: false,        // has been connected at least once (only then is their return news)
      voice: false,       // in the voice chat
      voiceMuted: false,
      autoplay: false,    // asked the computer to play for them
    };
    this.members.set(m.id, m);
    if (!this.hostId && !isBot) this.hostId = m.id;
    return m;
  }

  removeMember(id, reason) {
    const m = this.members.get(id);
    if (!m) return;
    for (const res of m.clients) {
      countClient(res.peerIp, -1);
      sse(res, { type: 'kicked', reason: reason || 'left' });
      res.end();
    }
    m.clients.clear();
    this.members.delete(id);
    if (this.game && this.game.players.includes(id)) this.game.removePlayer(id);
    if (this.hostId === id) this.pickNewHost();
    if (!this.humans.length) this.destroy();
  }

  pickNewHost() {
    const humans = this.humans;
    const next = humans.find(h => h.connected) || humans[0];
    this.hostId = next ? next.id : null;
  }

  destroy() {
    for (const t of this.timers) clearTimeout(t);
    this.timers = [];
    for (const req of this.requests.values()) this.settle(req, { gone: true });
    this.requests.clear();
    rooms.delete(this.code);
  }

  // ---------- who may join ----------

  isBlocked(dev, ip) {
    const until = key => (key && this.blocked.get(key)) || 0;
    return Math.max(until(dev), until(ip && `ip:${ip}`)) > Date.now();
  }

  // A wrong code counts against the room too, so guessing all 10 000 from many addresses at
  // once still takes days; after PIN_MAX_FAILS wrong ones the code is locked for good.
  checkPin(raw, dev) {
    const now = Date.now();
    if (this.pinDead) throw new GameError('pinDead', {}, 429);
    this.pinFails = this.pinFails.filter(at => now - at < 10 * 60e3);
    if (this.pinFails.length >= 40) throw new GameError('pinLocked', { minutes: Math.max(1, Math.ceil((this.pinFails[0] + 10 * 60e3 - now) / 60e3)) }, 429);
    const ok = sameSecret(typeof raw === 'string' ? raw.trim() : '', this.pin);
    if (!ok) {
      this.pinFails.push(now);
      if (++this.pinFailsAll >= PIN_MAX_FAILS && !this.pinDead) {
        this.pinDead = true;
        this.system('pinDead');
        this.broadcast();   // the host's lobby shows that the code needs changing
      }
      if (dev && !limiter.allow('pin', `${this.code}|${dev}`)) throw new GameError('rateLimited', { retryAfter: limiter.retryAfter('pin', `${this.code}|${dev}`) }, 429);
    }
    return ok;
  }

  // Someone asks to come in. Their next request is held open until the host answers.
  askToJoin({ name, dev, ip }) {
    const key = dev || ip;
    // turned away: by this browser, or (one that keeps changing its name) as a whole address
    const no = this.noes.get(key) || this.noes.get(`ip:${ip}`);
    if (no && no.until > Date.now()) throw new GameError('askCooldown', {}, 403);
    const waiting = [...this.requests.values()].find(r => r.key === key && !r.decision);
    if (waiting) return waiting;
    if (this.requests.size >= MAX_REQUESTS) throw new GameError('tooManyRequests', {}, 429);
    const req = { id: randomId(4), token: randomId(16), name: cleanName(name), dev, key, ip, at: Date.now(), polledAt: Date.now(), waiters: new Set(), decision: null };
    this.requests.set(req.id, req);
    return req;
  }

  // The person asking keeps one request open; it is answered the moment the host decides, or
  // says "still waiting" after TIMINGS.hold so the connection is renewed.
  hold(token, res) {
    const req = [...this.requests.values()].find(r => sameSecret(token, r.token));
    if (!req) return false;
    req.polledAt = Date.now();
    if (req.decision) { this.deliver(res, req.decision); return true; }
    req.waiters.add(res);
    const drop = () => {
      req.waiters.delete(res);
      // The first request is the only one with no token to come back with: if its
      // connection goes before any answer, whoever asked is gone (closed the tab, gave
      // up). A later one may be a connection that merely dropped: it waits to be renewed.
      if (!req.decision && !req.renewed && !req.waiters.size && !res.writableEnded && this.requests.get(req.id) === req) {
        this.requests.delete(req.id);
        this.broadcast();
      }
    };
    res.on('close', drop);
    setTimeout(() => {
      if (!req.waiters.delete(res)) return;
      res.off('close', drop);
      // still waiting: the token lets the browser ask again, or take the request back
      req.renewed = true;
      json(res, 200, { pending: true, request: req.token });
    }, TIMINGS.hold).unref();
    return true;
  }

  // Ends a join request. The answer is kept for a moment: the person may be between two polls.
  settle(req, result) {
    req.decision = result;
    req.answeredAt = Date.now();
    for (const res of req.waiters) this.deliver(res, result);
    req.waiters.clear();
  }

  deliver(res, result) {
    if (result.gone) return fail(res, 404, 'roomNotFound', { code: this.code });
    if (result.full) return fail(res, 409, 'roomFullMax', { max: this.maxMembers });
    if (result.cancelled) return json(res, 200, { cancelled: true });
    if (result.declined) return json(res, 200, { declined: true, reason: result.reason });
    json(res, 200, { code: this.code, game: this.kind.id, id: result.member.id, token: result.member.token });
  }

  // ---------- the room itself ----------

  pushChat(entry) {
    const msg = { id: randomId(3), at: Date.now(), ...entry };
    this.chat.push(msg);
    if (this.chat.length > 120) this.chat.shift();
    this.sendAll({ type: 'chat', msg });
  }

  system(code, params = {}) { this.pushChat({ system: true, code, params, text: systemText(code, params) }); }

  view(memberId) {
    const host = this.hostId === memberId;
    const members = [...this.members.values()].map(m => ({
      id: m.id, name: m.name, isBot: m.isBot, connected: m.connected, waiting: m.waiting, color: m.color,
      voice: m.voice, voiceMuted: m.voiceMuted, autoplay: m.autoplay,
    }));
    return {
      code: this.code,
      gameType: this.kind.id,
      me: memberId,
      hostId: this.hostId,
      members,
      settings: this.settings,
      minPlayers: this.kind.minPlayers,
      maxPlayers: this.kind.maxPlayers,
      privacy: this.privacy,
      // the room's code and its invite link get friends in without it: the host's to hand out
      pin: host ? this.pin : null,
      pinDead: host ? this.pinDead : false,
      inviteKey: host ? this.key : null,
      requests: host ? [...this.requests.values()].filter(r => !r.decision).map(r => ({ id: r.id, name: r.name })) : [],
      game: this.game ? this.game.view(memberId) : null,
      paused: this.paused,
      serverTime: Date.now(),
    };
  }

  send(memberId, msg) {
    const m = this.members.get(memberId);
    if (!m) return;
    for (const res of m.clients) sse(res, msg);
  }

  sendAll(msg) {
    const data = JSON.stringify(msg);
    for (const m of this.members.values()) for (const res of m.clients) frame(res, `data: ${data}\n\n`);
  }

  broadcast() {
    this.lastActive = Date.now();
    for (const m of this.members.values()) {
      if (!m.clients.size) continue;
      const data = JSON.stringify({ type: 'state', state: this.view(m.id) });
      for (const res of m.clients) frame(res, `data: ${data}\n\n`);
    }
    this.schedule();
  }

  safely(fn) {
    try { fn(); } catch (err) {
      if (!(err instanceof GameError)) console.error(`[room ${this.code}]`, err);
    }
  }

  // Everything time-based (bot turns, autopilot, turn timers; the game says which) is
  // re-planned after each broadcast. Plans are keyed so re-planning never re-rolls dice.
  schedule() {
    for (const t of this.timers) clearTimeout(t);
    this.timers = [];
    const used = new Map();
    const usedTimes = new Set();
    const plannedKeys = new Map(); // timestamp value -> key(s) so at() marks real clocks explicitly
    const plan = (key, make) => {
      const v = this.plans.has(key) ? this.plans.get(key) : make();
      used.set(key, v);
      if (this.timePlans.has(key)) usedTimes.add(key);
      if (typeof v === 'number') {
        const list = plannedKeys.get(v) || [];
        list.push(key);
        plannedKeys.set(v, list);
      }
      return v;
    };
    const at = (time, fn) => {
      const keys = plannedKeys.get(time);
      if (keys) for (const k of keys) usedTimes.add(k);
      this.timers.push(setTimeout(() => this.safely(fn), Math.max(0, time - Date.now())));
    };
    const g = this.game;

    // on hold: no bot moves, no autopilot, no turn timers (they are shifted on resume)
    if (g && this.anyoneConnected && !this.paused) this.kind.schedule(this, { plan, at, scale: TIMINGS.botScale });
    else if (this.paused) {
      for (const [k, v] of this.plans) used.set(k, v);
      for (const k of this.timePlans) usedTimes.add(k);
    }

    // hand the crown over if the host has been gone a while
    const host = this.members.get(this.hostId);
    if (host && !host.connected) {
      const other = this.humans.find(h => h.connected);
      if (other) {
        at(plan(`host:${host.id}:${host.disconnectedAt}`, () => (host.disconnectedAt || Date.now()) + 20000), () => {
          if (this.members.get(this.hostId)?.connected) return;
          this.pickNewHost();
          const nh = this.members.get(this.hostId);
          if (nh) this.system('newHost', { name: nh.name });
          this.broadcast();
        });
      }
    }
    this.plans = used;
    this.timePlans = usedTimes;
  }

  // Off hold: every clock in the game moves on by the time it was stopped, so a turn timer
  // picks up where it was and nobody's turn ran out during the break.
  resume() {
    if (!this.paused) return;
    const ms = Date.now() - this.paused.at;
    this.paused = null;
    if (this.game && this.kind.shiftClock) this.kind.shiftClock(this.game, ms);
    for (const k of this.timePlans) {
      const v = this.plans.get(k);
      if (typeof v === 'number') this.plans.set(k, v + ms);
    }
  }

  handleAction(m, body) {
    const g = this.game;
    const isHost = this.hostId === m.id;
    const needHost = () => { if (!isHost) throw new GameError('hostOnly'); };
    const needGame = () => { if (!this.game) throw new GameError('noGame'); return this.game; };
    // "too fast" answers carry a number of seconds, so the client needn't guess
    const ok = (name, key = m.id) => {
      if (!limiter.allow(name, key)) throw new GameError('rateLimited', { retryAfter: limiter.retryAfter(name, key) }, 429);
    };
    ok('action');

    switch (body.action) {
      case 'settings':
        needHost();
        if (g && g.phase !== 'gameOver') throw new GameError('rulesBetweenGames');
        this.settings = this.kind.sanitizeSettings(body.settings, this.settings);
        break;
      case 'privacy': {
        needHost();
        ok('privacy');
        const mode = body.privacy;
        if (!PRIVACY.includes(mode)) throw new GameError('badPrivacy');
        if (mode === 'locked') {
          // keeping the same code keeps the invite link working; a new code makes a new link
          const pin = typeof body.pin === 'string' && PIN_RE.test(body.pin.trim()) ? body.pin.trim()
            : this.privacy === 'locked' ? this.pin : null;
          if (!pin) throw new GameError('needPin');
          if (pin !== this.pin) { this.key = randomId(9); this.pinFails = []; this.pinFailsAll = 0; this.pinDead = false; }
          this.pin = pin;
        } else { this.pin = null; this.key = null; this.pinFails = []; this.pinFailsAll = 0; this.pinDead = false; }
        if (mode !== 'approval') for (const r of this.requests.values()) if (!r.decision) this.settle(r, { declined: true, reason: 'privacy' });
        this.privacy = mode;
        break;
      }
      case 'addBot': {
        needHost();
        if (this.members.size >= this.maxMembers) throw new GameError('roomFull');
        const used = new Set([...this.members.values()].map(x => x.name));
        const name = BOT_NAMES.find(n => !used.has(n)) || 'Bot';
        const bot = this.addMember({ name, isBot: true });
        this.system('botJoined', { name: bot.name, waiting: bot.waiting });
        break;
      }
      case 'kick': {
        needHost();
        const target = this.members.get(body.target);
        if (!target) throw new GameError('noSuchPlayer');
        if (target.id === m.id) throw new GameError('useLeave');
        // a kick they can undo with one tap would be no kick at all
        if (target.dev) this.blocked.set(target.dev, Date.now() + KICK_BLOCK_MS);
        // In a room with a code they still hold the invite link: a fresh browser id would walk
        // straight back in, so their address waits too. (Not in an open room, where that would
        // only shut out the rest of their Wi-Fi: anyone may walk in there anyway.)
        if (this.privacy === 'locked' && target.ip) this.blocked.set(`ip:${target.ip}`, Date.now() + KICK_BLOCK_MS);
        this.removeMember(target.id, 'kicked');
        this.system('removed', { name: target.name });
        break;
      }
      case 'request': {
        // the host answers someone who asked to join (a second tap on a request that is
        // already answered is fine: there is simply nothing left to do)
        needHost();
        const req = this.requests.get(String(body.target));
        if (!req) throw new GameError('noSuchRequest');
        if (req.decision) break;
        if (body.accept !== true) {
          const count = (this.noes.get(req.key)?.count || 0) + 1;
          // asked again after a no: longer to wait each time, and the third no is final
          const until = count >= 3 ? Infinity : Date.now() + (count === 1 ? 60e3 : 10 * 60e3);
          this.noes.set(req.key, { count, until });
          // A script that asks again under a new name each time is felt by its address: six
          // turned away within ten minutes, and the address waits half an hour.
          const lately = (this.turnedAway.get(req.ip) || []).filter(at => Date.now() - at < 10 * 60e3);
          lately.push(Date.now());
          this.turnedAway.set(req.ip, lately);
          if (lately.length >= TURNED_AWAY_MAX) this.noes.set(`ip:${req.ip}`, { count: 1, until: Date.now() + 30 * 60e3 });
          this.settle(req, { declined: true });
          break;
        }
        if (this.members.size >= this.maxMembers) { this.settle(req, { full: true }); break; }
        const joined = this.addMember({ name: req.name, dev: req.dev, ip: req.ip });
        this.system('joined', { name: joined.name, waiting: joined.waiting });
        this.settle(req, { member: joined });
        break;
      }
      case 'start': {
        needHost();
        if (g && g.phase !== 'gameOver') throw new GameError('gameRunning');
        const ids = [...this.members.keys()];
        if (ids.length < this.kind.minPlayers) throw new GameError(this.kind.minPlayers > 2 ? 'needThreePlayers' : 'needTwoBot');
        if (ids.length > this.kind.maxPlayers) throw new GameError('tooManyPlayers', { max: this.kind.maxPlayers });
        for (const x of this.members.values()) x.waiting = false;
        this.paused = null;
        this.game = this.kind.create(ids, this.settings);
        this.plans.clear();
        const { code, params } = this.kind.startMessage(this.settings);
        this.system(code, params);
        break;
      }
      case 'nextRound': {
        needHost();
        const game = needGame();
        if (game.phase !== 'roundOver') throw new GameError('roundNotOver');
        for (const x of this.members.values()) {
          if (x.waiting) { game.addPlayer(x.id); x.waiting = false; }
        }
        game.nextRound();
        break;
      }
      case 'pause': {
        needHost();
        const game = needGame();
        const on = body.on === true;
        if (on === Boolean(this.paused)) break;
        if (on) {
          if (game.phase === 'gameOver') throw new GameError('gameOver');
          this.paused = { by: m.id, at: Date.now() };
          this.system('paused', { name: m.name });
        } else {
          this.resume();
          this.system('resumed', { name: m.name });
        }
        break;
      }
      case 'lobby':
        needHost();
        this.resume();
        this.game = null;
        for (const x of this.members.values()) x.waiting = false;
        this.system('lobby');
        break;
      case 'chat': {
        ok('chat');
        const text = cleanText(body.text, 240);
        if (!text) return false;
        this.pushChat({ from: m.id, name: m.name, color: m.color, text });
        return false;
      }
      // Voice chat is peer to peer (WebRTC); the server only says who's in it and passes
      // the connection setup messages (offers, answers, ICE candidates) between browsers.
      case 'voice': {
        const want = Boolean(body.on);
        if (want && !m.voice && [...this.members.values()].filter(x => x.voice).length >= MAX_VOICE) {
          throw new GameError('voiceFull', { max: MAX_VOICE }, 409);
        }
        m.voice = want;
        m.voiceMuted = m.voice && Boolean(body.muted);
        break;
      }
      case 'signal': {
        // only someone in the voice chat has anything to set up, a few times a second at most
        if (!m.voice) throw new GameError('voiceFirst');
        const target = this.members.get(body.target);
        if (!target || target.isBot || target.id === m.id) throw new GameError('noSuchPlayer');
        if (!body.data || typeof body.data !== 'object') return false;
        if (JSON.stringify(body.data).length > 8192) throw new GameError('requestTooLarge');
        const pair = `${m.id}>${target.id}`;
        ok('signal');
        ok('signalPair', pair);
        if (body.data.sdp?.type === 'offer') ok('offer', pair);
        this.send(target.id, { type: 'signal', from: m.id, data: body.data });
        return false;
      }
      // the computer plays for you (like when you drop) until you switch it off or move
      case 'autoplay':
        m.autoplay = Boolean(body.on);
        break;
      case 'react':
        ok('react');
        if (!REACTIONS.includes(body.emoji)) throw new GameError('unknownReaction');
        this.sendAll({ type: 'react', from: m.id, emoji: body.emoji });
        return false;
      case 'leave':
        this.system('left', { name: m.name });
        this.removeMember(m.id, 'left');
        break;
      default: {
        // everything else is a move in the game; making one yourself means you're back
        if (this.paused) throw new GameError('paused');
        const changed = Boolean(this.kind.action(this, m, body));
        const was = m.autoplay;
        m.autoplay = false;
        return changed || was;
      }
    }
    return true;
  }
}

// One line of an event stream. Never written to a connection that is already gone.
function frame(res, data) {
  if (res.destroyed || res.writableEnded) return;
  res.write(data);
}

function sse(res, msg) {
  frame(res, `data: ${JSON.stringify(msg)}\n\n`);
}

function fail(res, status, code, params) {
  json(res, status, { error: errorText(code, params), code, params });
}

function json(res, status, data) {
  if (res.writableEnded || res.destroyed) return;
  const body = JSON.stringify(data);
  res.writeHead(status, {
    ...SECURITY_HEADERS,
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
    ...(status === 429 ? { 'Retry-After': String(data.params?.retryAfter || 5) } : {}),
  });
  res.end(body);
}

// Counts a hit and answers for us when it was one too many. Without a key (an older page
// that sends no device id) only the per-address limits apply.
function limit(res, name, key) {
  if (key && !limiter.allow(name, key)) {
    fail(res, 429, 'rateLimited', { retryAfter: limiter.retryAfter(name, key) });
    return false;
  }
  return true;
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    let tooBig = false;
    req.on('data', chunk => {
      if (tooBig) return;   // answered already: what keeps coming is drained, unread
      size += chunk.length;
      if (size > 64 * 1024) {
        tooBig = true;
        chunks.length = 0;
        reject(new GameError('requestTooLarge', {}, 413));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (tooBig) return;
      if (!chunks.length) return resolve({});
      try {
        const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        // only a plain object: an array, a string or null has no business here
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('not an object');
        resolve(parsed);
      } catch { reject(new GameError('badJson')); }
    });
    req.on('error', () => reject(new GameError('badJson')));
  });
}

function findMember(code, token) {
  const room = rooms.get(String(code || '').toUpperCase());
  if (!room || typeof token !== 'string') return {};
  const member = [...room.members.values()].find(m => sameSecret(token, m.token));
  return member ? { room, member } : { room };
}

// A stream (or a first poll) opens with a one-use ticket from POST /api/ticket, never with the
// session token itself: URLs end up in proxy logs, and a spent ticket is worth nothing.
function admit(ticket, ip, res) {
  const t = tickets.get(ticket);
  tickets.delete(ticket);   // one ticket, one connection: a logged URL is worth nothing later
  if (!t || t.expiresAt < Date.now() || !rooms.has(t.room.code) || !t.room.members.has(t.member.id)) {
    fail(res, 404, 'memberNotFound');
    return null;
  }
  if (!limiter.allow('open', ip)) {
    fail(res, 429, 'rateLimited', { retryAfter: limiter.retryAfter('open', ip) });
    return null;
  }
  if (openClients >= MAX_CLIENTS || (clientsPerIp.get(ip) || 0) >= MAX_CLIENTS_PER_IP) {
    fail(res, 503, 'tooManyConnections');
    return null;
  }
  if (t.member.clients.size >= MAX_CLIENTS_PER_MEMBER) {
    fail(res, 429, 'tooManyConnections');
    return null;
  }
  return t;
}

function serveStatic(req, res, url) {
  let pathname;
  try { pathname = decodeURIComponent(url.pathname); } catch { res.writeHead(400, SECURITY_HEADERS); res.end(); return; }
  if (pathname.includes('\0')) { res.writeHead(400, SECURITY_HEADERS); res.end(); return; }
  // /uno -> /uno/ so the page's relative links resolve
  if (GAMES[pathname.slice(1)]) return redirect(res, `${pathname}/${url.search}`);
  // invite links (/?room=CODE) go straight to the room's game; k is the key that gets past its code
  const code = (url.searchParams.get('room') || '').toUpperCase();
  if (pathname === '/' && /^[A-Z]{4}$/.test(code) && rooms.has(code)) {
    const key = url.searchParams.get('k');
    return redirect(res, `/${rooms.get(code).kind.id}/?room=${code}${key && KEY_RE.test(key) ? `&k=${key}` : ''}`);
  }
  const found = STATIC.find(([p]) => pathname.startsWith(p));
  if (!found) return notFound(res);
  const [prefix, dir] = found;
  let rel = pathname.slice(prefix.length);
  if (rel === '' || rel.endsWith('/')) rel += 'index.html';
  const file = path.normalize(path.join(dir, rel));
  if (!file.startsWith(dir + path.sep)) { res.writeHead(403, SECURITY_HEADERS); res.end(); return; }
  // Only what a browser shows or runs comes out of the public folders: no metadata (a
  // package.json only tells Node how to read the files), nothing that starts with a dot.
  const ext = path.extname(file).toLowerCase();
  if (!MIME[ext] || path.basename(file) === 'package.json' || /(^|[\\/])\./.test(rel)) return notFound(res);
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) return notFound(res);
    // compressed once per file, then served from memory until the file changes
    let entry = fileCache.get(file);
    if (!entry || entry.mtime !== st.mtimeMs || entry.size !== st.size) {
      const raw = fs.readFileSync(file);
      entry = { mtime: st.mtimeMs, size: st.size, etag: `W/"${st.size.toString(16)}-${Math.floor(st.mtimeMs).toString(16)}"`, raw,
        br: zlib.brotliCompressSync(raw, { quality: 5 }), gzip: zlib.gzipSync(raw) };
      if (fileCache.size > 64) fileCache.clear();
      fileCache.set(file, entry);
    }
    const type = MIME[ext];
    if (req.headers['if-none-match'] === entry.etag) {
      res.writeHead(304, { ...SECURITY_HEADERS, 'Content-Type': type, 'Cache-Control': 'no-cache', ETag: entry.etag, Vary: 'Accept-Encoding' });
      res.end();
      return;
    }
    const accept = String(req.headers['accept-encoding'] || '');
    const packed = accept.includes('br') ? entry.br : accept.includes('gzip') ? entry.gzip : null;
    res.writeHead(200, {
      ...SECURITY_HEADERS,
      'Content-Type': type,
      'Cache-Control': 'no-cache',
      ETag: entry.etag,
      Vary: 'Accept-Encoding',
      ...(packed ? { 'Content-Encoding': accept.includes('br') ? 'br' : 'gzip', 'Content-Length': packed.length } : { 'Content-Length': entry.raw.length }),
    });
    res.end(packed || entry.raw);
  });
}
const fileCache = new Map();   // file -> { mtime, size, etag, raw, br, gzip }

function notFound(res) {
  res.writeHead(404, { ...SECURITY_HEADERS, 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end('Not found');
}

function redirect(res, location) {
  res.writeHead(302, { ...SECURITY_HEADERS, Location: location, 'Cache-Control': 'no-store' });
  res.end();
}

function openStream(req, res, ticket, ip) {
  const t = admit(ticket, ip, res);
  if (!t) return;
  req.socket.setTimeout(0);
  req.socket.setNoDelay(true);
  res.writeHead(200, {
    ...SECURITY_HEADERS,
    // exactly this (no charset): tunnels/proxies match it to stream instead of buffering
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  frame(res, 'retry: 1500\n\n');
  attachClient(t.room, t.member, res, ip);
  req.on('close', () => detachClient(t.room, t.member, res));
}

// A member's clients are anything with write()/end() that takes SSE frames: a live
// event stream, or a PollClient for networks that hold streams back.
function attachClient(room, member, client, ip) {
  const wasConnected = member.connected;
  room.visited = true;
  client.peerIp = ip;
  countClient(ip, 1);
  member.clients.add(client);
  // "back" is said from the second time on, and not when the line was cut for a moment (a
  // page being reloaded): how long they were gone is read before it's forgotten
  const goneFor = member.disconnectedAt ? Date.now() - member.disconnectedAt : Infinity;
  member.connected = true;
  member.disconnectedAt = null;
  sse(client, { type: 'chatHistory', messages: room.chat });
  if (!wasConnected && member.seen && goneFor >= BACK_AFTER_MS && room.members.size > 1) room.system('connected', { name: member.name });
  member.seen = true;
  room.broadcast();
}

function detachClient(room, member, client) {
  if (!member.clients.delete(client)) return;
  countClient(client.peerIp, -1);
  if (member.clients.size || !room.members.has(member.id)) return;
  member.connected = false;
  member.disconnectedAt = Date.now();
  member.voice = false; // a reloaded page has to turn its mic back on
  room.broadcast();
}

// ---------------- long polling ----------------
// Some proxies (Cloudflare quick tunnels among them) deliver an event stream only when
// it closes. Those browsers poll instead: each request is held open until there is
// something to say, so updates still arrive right away.

const POLL_HOLD_MS = 25000;   // answer an idle poll after this long
const POLL_GONE_MS = 12000;   // no poll for this long = disconnected
const polls = new Map();      // cid -> PollClient

class PollClient {
  constructor(room, member) {
    this.id = randomId(12);
    this.room = room;
    this.member = member;
    this.queue = [];
    this.waiting = null;      // the held response
    this.holdTimer = 0;
    this.closed = false;
    this.seen = Date.now();
  }

  write(data) {
    if (!data.startsWith('data: ')) return; // pings and retry hints are for streams
    this.queue.push(JSON.parse(data.slice(6)));
    if (this.waiting) setImmediate(() => this.flush()); // let a burst of writes batch up
  }

  end() {
    this.closed = true;
    if (this.waiting) setImmediate(() => this.flush());
  }

  hold(res) {
    this.seen = Date.now();
    if (this.waiting) this.flush(); // a newer poll replaces the old one
    this.waiting = res;
    res.on('close', () => { if (this.waiting === res) { this.waiting = null; clearTimeout(this.holdTimer); } });
    if (this.queue.length || this.closed) return this.flush();
    this.holdTimer = setTimeout(() => this.flush(), POLL_HOLD_MS);
  }

  flush() {
    const res = this.waiting;
    if (!res) return;
    this.waiting = null;
    clearTimeout(this.holdTimer);
    json(res, 200, { cid: this.id, messages: this.queue.splice(0) });
    this.seen = Date.now();
    if (this.closed) polls.delete(this.id);
  }
}

function openPoll(req, res, body, ip) {
  const cid = typeof body.cid === 'string' ? body.cid : '';
  const known = cid && polls.get(cid);
  if (known) {
    // each answer is followed by the next poll at once, so this is counted loosely
    if (!limit(res, 'poll', ip)) return;
    req.socket.setTimeout(0);
    known.hold(res);
    return;
  }
  const t = admit(typeof body.ticket === 'string' ? body.ticket : '', ip, res);
  if (!t) return;
  req.socket.setTimeout(0);
  const client = new PollClient(t.room, t.member);
  polls.set(client.id, client);
  attachClient(t.room, t.member, client, ip);
  client.hold(res);
}

// Everything that expires: idle rooms, join requests nobody is waiting for, tickets, rate windows.
function sweep(now = Date.now()) {
  for (const room of [...rooms.values()]) {
    const idle = room.anyoneConnected ? 0 : now - room.lastActive;
    // a room nobody ever opened a stream for is someone who closed the tab: it goes sooner
    if (idle > (room.visited ? ROOM_IDLE_MS : ROOM_UNVISITED_MS)) {
      console.log(`Room ${room.code} closed (idle)`);
      room.destroy();
      continue;
    }
    let forgotten = false;
    for (const req of room.requests.values()) {
      // still asked for every TIMINGS.hold; an answer is kept 30 s for a poll on its way
      if (now - req.polledAt > TIMINGS.hold + 10e3) {
        if (!req.decision) forgotten = true;
        room.requests.delete(req.id);
      }
    }
    // the host's screen stops listing someone who is no longer asking
    if (forgotten) room.broadcast();
    for (const [dev, until] of room.blocked) if (until <= now) room.blocked.delete(dev);
    for (const [at, times] of room.turnedAway) {
      const keep = times.filter(t => now - t < 10 * 60e3);
      if (keep.length) room.turnedAway.set(at, keep); else room.turnedAway.delete(at);
    }
  }
  // a polling browser that stopped polling (closed tab, lost signal) is gone: drop its
  // connection, or it would count as connected for good
  for (const [cid, c] of polls) {
    if (now - c.seen > POLL_GONE_MS) {
      polls.delete(cid);
      c.closed = true;
      detachClient(c.room, c.member, c);
    }
  }
  for (const [ticket, t] of tickets) if (t.expiresAt <= now) tickets.delete(ticket);
  limiter.sweep(now);
}

async function handleApi(req, res, url, ip) {
  const route = url.pathname.slice('/api/'.length);
  // a known route asked for the wrong way is "not allowed", the rest is "not found"
  if (req.method !== 'GET' && req.method !== 'POST') return fail(res, 405, 'methodNotAllowed');
  if (req.method === 'GET' && !GET_ROUTES.has(route)) {
    return POST_ROUTES.has(route) ? fail(res, 405, 'methodNotAllowed') : fail(res, 404, 'notFound');
  }

  if (req.method === 'GET') {
    switch (route) {
      case 'stream': return openStream(req, res, url.searchParams.get('ticket'), ip);
      case 'info': return json(res, 200, { addresses: HOSTED_URL ? [] : lanAddresses(), port: server.address().port, online: ONLINE, publicUrl, iceServers: iceServers() });
      case 'games':
        return json(res, 200, { games: Object.values(GAMES).map(g => ({ id: g.id, name: g.name, minPlayers: g.minPlayers, maxPlayers: g.maxPlayers })) });
      case 'room': {
        // typing a code is cheap to try, so it is counted (the hub and the games share this)
        if (!limit(res, 'lookup', ip)) return;
        const code = String(url.searchParams.get('code') || '').toUpperCase();
        const room = rooms.get(code);
        return room
          ? json(res, 200, { code, game: room.kind.id, host: room.members.get(room.hostId)?.name || '', privacy: room.privacy, players: room.members.size, max: room.kind.maxPlayers,
            status: room.game ? (room.game.phase === 'gameOver' ? 'finished' : 'playing') : 'lobby' })
          : fail(res, 404, 'roomNotFound', { code });
      }
      case 'rooms': {
        if (!limit(res, 'read', ip)) return;
        const only = url.searchParams.get('game');
        // a locked room is private: it isn't listed, you need its code or its link
        const list = [...rooms.values()]
          .filter(r => r.anyoneConnected && r.privacy !== 'locked' && (!only || r.kind.id === only))
          .map(r => ({
            code: r.code,
            game: r.kind.id,
            host: r.members.get(r.hostId)?.name || '?',
            players: r.members.size,
            max: r.kind.maxPlayers,
            privacy: r.privacy,
            status: r.game ? (r.game.phase === 'gameOver' ? 'finished' : 'playing') : 'lobby',
          }));
        return json(res, 200, { rooms: list });
      }
      default: return fail(res, 404, 'notFound');
    }
  }

  if (req.method !== 'POST') return fail(res, 405, 'methodNotAllowed');
  if (!POST_ROUTES.has(route)) return fail(res, 404, 'notFound');
  // Only JSON, and that only from our own pages: a form or a plain request from another site
  // (which can be sent without the browser asking first) is turned away here.
  if (!/^application\/json\s*(?:;|$)/i.test(String(req.headers['content-type'] || '').trim())) return fail(res, 415, 'unsupportedMediaType');
  const body = await readBody(req);

  if (route === 'create') {
    if (rooms.size >= MAX_ROOMS) {
      // make room first: drop lobbies that sat alone and empty for a while
      const now = Date.now();
      for (const r of rooms.values()) {
        if (r.humans.length === 1 && !r.game && now - r.createdAt > 5 * 60e3) {
          r.destroy();
          if (rooms.size < MAX_ROOMS) break;
        }
      }
      if (rooms.size >= MAX_ROOMS) return fail(res, 503, 'tooManyRooms');
    }
    const gameId = body.game || 'uno';
    if (!GAMES[gameId]) return fail(res, 400, 'unknownGame');
    const privacy = body.privacy ?? 'open';
    if (!PRIVACY.includes(privacy)) return fail(res, 400, 'badPrivacy');
    let pin = null;
    if (privacy === 'locked') {
      pin = typeof body.pin === 'string' ? body.pin.trim() : '';
      if (!PIN_RE.test(pin)) return fail(res, 400, 'needPin');
    }
    const dev = cleanDevice(body.device);
    if (!limit(res, 'create', dev) || !limit(res, 'createIp', ip)) return;
    // one browser, or one address, can't fill the server with empty rooms
    const holds = test => [...rooms.values()].filter(r => r.humans.some(test)).length;
    if (dev && holds(m => m.dev === dev) >= ROOMS_PER_DEVICE) return fail(res, 409, 'tooManyOwnRooms', { max: ROOMS_PER_DEVICE });
    if ([...rooms.values()].filter(r => r.by === ip).length >= ROOMS_PER_IP) return fail(res, 409, 'tooManyRooms');
    const room = new Room(newRoomCode(), gameId, { privacy, pin });
    room.by = ip;
    rooms.set(room.code, room);
    const m = room.addMember({ name: cleanName(body.name), dev, ip });
    room.system('created', { name: m.name });
    console.log(`Room ${room.code} (${room.kind.name}) created by ${m.name}`);
    return json(res, 200, { code: room.code, game: gameId, id: m.id, token: m.token });
  }

  if (route === 'join') {
    const code = String(body.code || '').toUpperCase().trim();
    const room = rooms.get(code);
    if (!room) return fail(res, 404, 'roomNotFound', { code });
    // a code typed into the wrong game's page: the client moves over to the right one
    if (body.game && body.game !== room.kind.id) return fail(res, 409, 'wrongGame', { game: room.kind.id });
    const dev = cleanDevice(body.device);
    if (!limit(res, 'join', dev) || !limit(res, 'joinIp', ip)) return;
    // giving up before the first request was answered: there is no token for it yet, but
    // the browser's own id says which of the requests waiting is theirs
    if (body.cancel === true && typeof body.request !== 'string') {
      const key = cleanDevice(body.device) || ip;
      const req = [...room.requests.values()].find(r => r.key === key && !r.decision);
      if (req) {
        room.requests.delete(req.id);
        room.settle(req, { cancelled: true });
        room.broadcast();
      }
      return json(res, 200, { cancelled: true });
    }
    // someone already waiting for the host's answer keeps asking: each request is held open
    // until there is one. The same call takes the request back.
    if (typeof body.request === 'string') {
      const req = [...room.requests.values()].find(r => sameSecret(body.request, r.token));
      if (!req) return fail(res, 404, 'noSuchRequest');
      if (body.cancel === true) {
        room.requests.delete(req.id);
        room.settle(req, { cancelled: true });
        room.broadcast();
        return json(res, 200, { cancelled: true });
      }
      return void room.hold(req.token, res);
    }
    const existing = typeof body.token === 'string' && [...room.members.values()].find(m => sameSecret(body.token, m.token));
    if (existing) return json(res, 200, { code, game: room.kind.id, id: existing.id, token: existing.token });
    if (room.isBlocked(dev, ip)) return fail(res, 403, 'kicked');
    if (room.members.size >= room.maxMembers) return fail(res, 409, 'roomFullMax', { max: room.maxMembers });
    if (room.privacy === 'locked' && !sameSecret(typeof body.key === 'string' ? body.key : '', room.key)) {
      // the invite link carries a key; without it the room's 4-digit code is asked for.
      // Leaving it empty isn't a guess: it only asks for the code.
      if (typeof body.pin !== 'string' || !body.pin.trim()) return fail(res, 403, 'needPin');
      if (!room.checkPin(body.pin, dev)) return fail(res, 403, 'badPin');
    }
    if (room.privacy === 'approval') {
      const req = room.askToJoin({ name: body.name, dev, ip });
      room.broadcast(); // the host's screen lists who is asking
      room.hold(req.token, res);
      return;
    }
    const m = room.addMember({ name: cleanName(body.name), dev, ip });
    room.system('joined', { name: m.name, waiting: m.waiting });
    room.broadcast();
    return json(res, 200, { code, game: room.kind.id, id: m.id, token: m.token });
  }

  // A session that isn't there (it ended, or its token is being guessed) is "not found", and
  // can be asked for only so many times a minute from one address.
  const known = () => {
    const found = findMember(body.code, body.token);
    if (found.member || limiter.allow('authfail', ip)) return found;
    fail(res, 429, 'rateLimited', { retryAfter: limiter.retryAfter('authfail', ip) });
    return null;
  };

  if (route === 'check') {
    const found = known();
    if (!found) return;
    return found.member ? json(res, 200, { ok: true }) : fail(res, 404, 'sessionExpired');
  }

  if (route === 'ticket') {
    const found = known();
    if (!found) return;
    const { room, member } = found;
    if (!member) return fail(res, 404, 'memberNotFound');
    if (!limit(res, 'ticket', member.id)) return;
    const ticket = randomId(16);
    tickets.set(ticket, { room, member, expiresAt: Date.now() + TICKET_MS });
    return json(res, 200, { ticket });
  }

  if (route === 'poll') return openPoll(req, res, body, ip);

  if (route === 'action') {
    const found = known();
    if (!found) return;
    const { room, member } = found;
    if (!member) return fail(res, 404, 'memberNotFound');
    const changed = room.handleAction(member, body);
    if (changed && rooms.has(room.code)) room.broadcast();
    return json(res, 200, { ok: true });
  }

  return fail(res, 404, 'notFound');
}

const server = http.createServer(async (req, res) => {
  // a browser that hung up mid-answer must not take the server down with it
  res.on('error', () => {});
  let url;
  try { url = new URL(req.url, 'http://localhost'); } catch { return notFound(res); }
  const ip = pseudonym(clientIp(req, trustProxy(req)));
  try {
    if (url.pathname.startsWith('/api/')) {
      if (!hostAllowed(req, url.pathname)) return fail(res, 403, 'badHost');
      await handleApi(req, res, url, ip);
    } else if (url.pathname === '/healthz') {
      res.writeHead(200, { ...SECURITY_HEADERS, 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end('ok');
    } else if (req.method === 'GET' || req.method === 'HEAD') serveStatic(req, res, url);
    else fail(res, 405, 'methodNotAllowed');
  } catch (err) {
    if (!res.headersSent && !res.writableEnded) {
      if (err instanceof GameError) fail(res, err.status, err.code, err.params);
      else {
        console.error(err);
        fail(res, 500, 'serverError');
      }
    }
  }
});
// a request has this long to arrive completely; answers may take as long as they like
server.requestTimeout = 30000;
// (the timeout is looked at this often: left at its default, a slow body keeps its connection
// for up to twice as long)
if ('connectionsCheckingInterval' in server) server.connectionsCheckingInterval = 5000;
server.headersTimeout = 20000;
server.keepAliveTimeout = 65000;

// keep SSE connections alive through sleepy Wi-Fi and phones
setInterval(() => {
  for (const room of rooms.values()) {
    for (const m of room.members.values()) for (const res of m.clients) frame(res, ': ping\n\n');
  }
}, 15000).unref();

setInterval(() => sweep(), 10000).unref();

// A crash would end every game on the server. Log what broke and carry on, unless it keeps
// breaking: then a clean restart (the host platform does it) is the better bet.
const breaks = [];
for (const event of ['uncaughtException', 'unhandledRejection']) {
  process.on(event, err => {
    breaks.push(Date.now());
    while (breaks.length && breaks[0] < Date.now() - 60e3) breaks.shift();
    console.error(event, err);
    if (breaks.length > 20) process.exit(1);
  });
}

function openUrl(url) {
  const [cmd, args] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]]
    : process.platform === 'darwin' ? ['open', [url]]
      : ['xdg-open', [url]];
  try { spawn(cmd, args, { stdio: 'ignore', detached: true, windowsHide: true }).unref(); } catch { /* ignore */ }
}

let activeTunnel = null;
function shutdown() {
  activeTunnel?.stop();
  activeTunnel = null;
  for (const r of [...rooms.values()]) r.destroy();
  server.closeAllConnections?.();
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 1500).unref();
}

function listen(port, attemptsLeft = 10) {
  server.once('error', err => {
    if (err.code === 'EADDRINUSE' && attemptsLeft > 0) {
      console.log(`Port ${port} is busy, trying ${port + 1}...`);
      listen(port + 1, attemptsLeft - 1);
    } else {
      console.error(err);
      process.exit(1);
    }
  });
  server.listen(port, '0.0.0.0', () => {
    const p = server.address().port;
    const line = '='.repeat(56);
    console.log(`\n${line}\n  Game Night is running! (${Object.values(GAMES).map(g => g.name).join(', ')})\n${line}`);
    console.log(`  On this PC:        http://localhost:${p}`);
    const addrs = lanAddresses();
    if (!addrs.length) console.log('  (no network found: connect to Wi-Fi or turn on Mobile Hotspot)');
    for (const a of addrs) {
      const note = a.address.startsWith('169.254.') ? '  (link-local, may not work)' : '';
      console.log(`  Friends open:      http://${a.address}:${p}   [${a.iface}]${note}`);
    }
    console.log(`${line}\n  Press Ctrl+C to stop.\n`);
    if (OPEN_BROWSER) openUrl(`http://localhost:${p}`);
    if (ONLINE) goOnline(p);
  });
}

function goOnline(port) {
  console.log('  Opening the online link...');
  startTunnel(port, {
    onUrl(url) {
      publicUrl = url;
      if (!url) return;
      const line = '='.repeat(56);
      console.log(`\n${line}\n  ONLINE! Friends anywhere can open:\n\n     ${url}\n\n  (it's also in the lobby, with a QR code)\n${line}\n`);
    },
  }).then(t => { activeTunnel = t; })
    .catch(err => console.log(`  Online mode failed: ${err.message}\n  Playing on the same Wi-Fi still works.`));
}

if (require.main === module) {
  for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, shutdown);
  listen(START_PORT);
}

module.exports = { server, rooms, Room, listen, GAMES, sweep, limiter, TIMINGS, PIN_MAX_FAILS, TURNED_AWAY_MAX, MAX_VOICE };
