'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const http = require('http');
const { server, rooms, sweep, limiter, TIMINGS, PIN_MAX_FAILS, TURNED_AWAY_MAX, MAX_VOICE } = require('../server');

let base;
const sleep = ms => new Promise(r => setTimeout(r, ms));
// a different "browser" for every player, as the pages send it
let devices = 0;
const dev = () => `device-${String(++devices).padStart(8, '0')}-aaaa`;

test.before(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

test.after(() => {
  for (const r of rooms.values()) r.destroy();
  server.closeAllConnections?.();
  server.close();
});

async function post(path, body) {
  const res = await fetch(`${base}/api/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return { status: res.status, data: await res.json(), res };
}
const get = async (path, opts) => (await fetch(`${base}${path}`, opts)).json();

// Minimal SSE client on top of fetch streaming. The stream opens with a one-use ticket.
function listen(session) {
  const ctrl = new AbortController();
  const client = { states: [], chats: [], signals: [], kicked: null, latest: null, waiters: [] };
  client.close = () => ctrl.abort();
  client.waitFor = (pred, ms = 8000) => new Promise((resolve, reject) => {
    if (client.latest && pred(client.latest)) return resolve(client.latest);
    const timer = setTimeout(() => reject(new Error('timed out waiting for state')), ms);
    client.waiters.push({ pred, resolve: s => { clearTimeout(timer); resolve(s); } });
  });
  (async () => {
    const { ticket } = (await post('ticket', session)).data;
    const res = await fetch(`${base}/api/stream?ticket=${ticket}`, { signal: ctrl.signal });
    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let buf = '';
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      let idx;
      while ((idx = buf.indexOf('\n\n')) >= 0) {
        const chunk = buf.slice(0, idx);
        buf = buf.slice(idx + 2);
        const line = chunk.split('\n').find(l => l.startsWith('data: '));
        if (!line) continue;
        const msg = JSON.parse(line.slice(6));
        if (msg.type === 'state') {
          client.latest = msg.state;
          client.states.push(msg.state);
          client.waiters = client.waiters.filter(w => (w.pred(msg.state) ? (w.resolve(msg.state), false) : true));
        } else if (msg.type === 'chat') client.chats.push(msg.msg);
        else if (msg.type === 'kicked') client.kicked = msg.reason;
        else if (msg.type === 'signal') client.signals.push(msg);
      }
    }
  })().catch(() => {});
  return client;
}

// the same room, opened by a host and one guest
async function pair(game = 'uno') {
  const host = (await post('create', { name: 'Host', game, device: dev() })).data;
  const hc = listen(host);
  await hc.waitFor(() => true);
  const guest = (await post('join', { code: host.code, name: 'Guest', device: dev() })).data;
  await hc.waitFor(s => s.members.length === 2);
  return { host, guest, hc };
}

test('static files are served, cached, and traversal is blocked', async () => {
  const hub = await fetch(`${base}/`);
  assert.equal(hub.status, 200);
  assert.match(await hub.text(), /Game Night/);
  const uno = await fetch(`${base}/uno/`);
  assert.match(await uno.text(), /UNO Night/);
  const mono = await fetch(`${base}/monopoly/`);
  assert.match(await mono.text(), /Monopoly/);
  const js = await fetch(`${base}/uno/js/app.js`);
  assert.match(js.headers.get('content-type'), /javascript/);
  const shared = await fetch(`${base}/shared/voice.js`);
  assert.equal(shared.status, 200);
  // a file the browser already has is not sent again
  const etag = js.headers.get('etag');
  assert.ok(etag);
  const again = await fetch(`${base}/uno/js/app.js`, { headers: { 'If-None-Match': etag } });
  assert.equal(again.status, 304);
  // and it is compressed on the way out (look at the wire: fetch un-packs it by itself)
  const wire = encoding => new Promise((resolve, reject) => {
    http.get({ host: '127.0.0.1', port: server.address().port, path: '/uno/js/app.js', headers: { 'Accept-Encoding': encoding } }, res => {
      let bytes = 0;
      res.on('data', d => { bytes += d.length; });
      res.on('end', () => resolve({ encoding: res.headers['content-encoding'], bytes }));
    }).on('error', reject);
  });
  const plain = await wire('identity');
  const zipped = await wire('gzip');
  assert.equal(plain.encoding, undefined);
  assert.equal(zipped.encoding, 'gzip');
  assert.ok(zipped.bytes < plain.bytes / 2, `${zipped.bytes} vs ${plain.bytes}`);
  // every shared module a game page imports is actually served
  for (const gameDir of ['uno', 'monopoly', 'ludo', 'checkers', 'morpion3', 'undercover', 'hub']) {
    const dir = path.join(__dirname, '..', gameDir, gameDir === 'hub' ? '' : 'public/js');
    for (const file of fs.readdirSync(dir).filter(f => f.endsWith('.js'))) {
      const src = fs.readFileSync(path.join(dir, file), 'utf8');
      for (const [, url] of src.matchAll(/from '(\/shared\/[^']+)'/g)) {
        assert.equal((await fetch(`${base}${url}`)).status, 200, `${gameDir}/${file} imports ${url}`);
      }
    }
  }
  const board = await (await fetch(`${base}/monopoly/board.json`)).json();
  assert.equal(board.squares.length, 40);
  const bare = await fetch(`${base}/monopoly`, { redirect: 'manual' });
  assert.equal(bare.status, 302);
  assert.equal(bare.headers.get('location'), '/monopoly/');
  for (const evil of ['/..%2fserver.js', '/uno/..%2f..%2fserver.js', '/shared/..%2fserver.js', '/%E0%A4%A', '/UNO/', '/uno/%00', '/package.json', '/server.js', '/.git/config',
    // only what a browser shows or runs: no metadata, nothing that starts with a dot
    '/shared/package.json', '/uno/js/package.json', '/monopoly/js/package.json.', '/shared/package.json%20', '/hub/.well-known/x', '/shared/.hidden.js', '/uno/js/.env', '/hub/README.txt']) {
    const res = await fetch(`${base}${evil}`);
    assert.ok([400, 403, 404].includes(res.status), `${evil} answered ${res.status}`);
  }
  // a request sent any other way than a GET of a page
  assert.equal((await fetch(`${base}/`, { method: 'POST' })).status, 405);
});

test('the server keeps strangers at the door', async () => {
  const page = await fetch(`${base}/hub.js`);
  for (const h of ['content-security-policy', 'x-content-type-options', 'x-frame-options', 'referrer-policy', 'permissions-policy']) {
    assert.ok(page.headers.get(h), h);
  }
  assert.match(page.headers.get('content-security-policy'), /script-src 'self'/);
  assert.equal(page.headers.get('cache-control'), 'no-cache');

  // Another site can't post here from a visitor's browser: only JSON is taken, and a
  // cross-origin JSON request makes the browser ask permission first (which is never given).
  const plain = await fetch(`${base}/api/create`, { method: 'POST', body: '{"name":"x"}' });
  assert.equal(plain.status, 415);
  // "json" has to mean exactly that: not something that merely starts with the word
  for (const [type, expected] of [['application/json-patch+json', 415], ['application/jsonx', 415], ['text/application/json', 415], ['application/json ; charset=utf-8', 200], [' application/json', 200]]) {
    const res = await fetch(`${base}/api/create`, { method: 'POST', headers: { 'Content-Type': type }, body: '{"name":"x"}' });
    assert.equal(res.status, expected, type);
    if (res.status === 200) await post('action', { ...(await res.json()), action: 'leave' });
  }
  const bare = await new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port: server.address().port, path: '/api/create', method: 'POST', headers: { 'Content-Length': 10 } }, res => { res.resume(); resolve(res.statusCode); });
    req.on('error', reject);
    req.end('{"name":"x"}');
  });
  assert.equal(bare, 415);
  // a body that is JSON but not an object, or not JSON at all
  for (const body of ['null', '[]', '"text"', '7', '{oops']) {
    const res = await fetch(`${base}/api/create`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });
    assert.equal(res.status, 400, body);
  }

  // DNS rebinding: somebody else's name pointing at this server gets no API to read.
  const under = (name, urlPath = '/api/rooms') => new Promise((resolve, reject) => {
    http.get({ host: '127.0.0.1', port: server.address().port, path: urlPath, headers: { Host: name } }, res => {
      res.resume();
      resolve(res.statusCode);
    }).on('error', reject);
  });
  assert.equal(await under('evil.example:3000'), 403);
  assert.equal(await under(`127.0.0.1:${server.address().port}`), 200);
  assert.equal(await under(`localhost:${server.address().port}`, '/api/info'), 200);
  // our own pages still load under any name: there is nothing private in them
  const rebinding = await new Promise((resolve, reject) => {
    http.get({ host: '127.0.0.1', port: server.address().port, path: '/', headers: { Host: 'evil.example:3000' } }, res => { res.resume(); resolve(res.statusCode); }).on('error', reject);
  });
  assert.equal(rebinding, 200);

  // an API answer is never cached by a proxy
  const info = await fetch(`${base}/api/info`);
  assert.equal(info.headers.get('cache-control'), 'no-store');
  assert.equal((await fetch(`${base}/api/nope`)).status, 404);
  assert.equal((await fetch(`${base}/api/create`)).status, 405);
});

test('a stream opens with a one-use ticket, never with the token', async () => {
  const host = (await post('create', { name: 'T', device: dev() })).data;
  // the token in a URL is worth nothing: only a ticket gets a stream, and it works once
  assert.equal((await fetch(`${base}/api/stream?code=${host.code}&token=${host.token}`)).status, 404);
  // long polling is POST-only so neither ticket nor cid ever appears in a URL / proxy log
  assert.equal((await fetch(`${base}/api/poll?code=${host.code}&token=${host.token}`)).status, 405);
  assert.equal((await post('poll', { code: host.code, token: host.token })).status, 404);
  assert.equal((await post('ticket', { code: host.code, token: 'not-a-token' })).status, 404);

  const { ticket } = (await post('ticket', host)).data;
  const ctrl = new AbortController();
  const open = await fetch(`${base}/api/stream?ticket=${ticket}`, { signal: ctrl.signal });
  assert.equal(open.status, 200);
  assert.match(open.headers.get('content-type'), /text\/event-stream/);
  assert.equal((await fetch(`${base}/api/stream?ticket=${ticket}`)).status, 404); // spent
  ctrl.abort();
  await sleep(100);

  // a ticket for someone who left, or a ticket that waited too long
  const guest = (await post('join', { code: host.code, name: 'G', device: dev() })).data;
  const old = (await post('ticket', guest)).data.ticket;
  const stale = (await post('ticket', host)).data.ticket;
  await post('action', { ...host, action: 'kick', target: guest.id });
  assert.equal((await fetch(`${base}/api/stream?ticket=${old}`)).status, 404);
  sweep(Date.now() + 60e3);
  assert.equal((await fetch(`${base}/api/stream?ticket=${stale}`)).status, 404);
  await post('action', { ...host, action: 'leave' });
});

test('eight streams per player at most, so one seat can\'t multiply its mail', async () => {
  const host = (await post('create', { name: 'Many', device: dev() })).data;
  const ctrl = new AbortController();
  const statuses = [];
  // each open stream is held on to on purpose: a response nobody keeps is garbage collected,
  // and its connection closes with it (that let a ninth in on a busy machine)
  const open = [];
  for (let i = 0; i < 9; i++) {
    const { ticket } = (await post('ticket', host)).data;
    const res = await fetch(`${base}/api/stream?ticket=${ticket}`, { signal: ctrl.signal });
    statuses.push(res.status);
    if (res.status === 200) open.push(res); else await res.body?.cancel();
  }
  assert.equal(open.length, 8);
  ctrl.abort();
  assert.equal(statuses.filter(s => s === 200).length, 8);
  assert.equal(statuses.at(-1), 429);
  await post('action', { ...host, action: 'leave' });
});

test('games, rooms per game, and invite links that find the right game', async () => {
  const { games } = await get('/api/games');
  assert.deepEqual(games.map(g => g.id), ['uno', 'monopoly', 'ludo', 'checkers', 'morpion3', 'undercover']);

  const m = (await post('create', { name: 'Rich', game: 'monopoly' })).data;
  assert.equal(m.game, 'monopoly');
  const u = (await post('create', { name: 'Cardy' })).data;
  assert.equal(u.game, 'uno');
  assert.equal((await post('create', { name: 'x', game: 'chess' })).status, 400);
  const mc = listen(m);
  const uc = listen(u);
  await mc.waitFor(s => s.gameType === 'monopoly');
  await uc.waitFor(s => s.gameType === 'uno');

  const only = await get('/api/rooms?game=monopoly');
  assert.ok(only.rooms.some(r => r.code === m.code && r.game === 'monopoly' && r.privacy === 'open'));
  assert.ok(!only.rooms.some(r => r.code === u.code));
  const all = await get('/api/rooms');
  assert.ok(all.rooms.some(r => r.code === u.code));

  const room = await get(`/api/room?code=${m.code.toLowerCase()}`);
  assert.equal(room.game, 'monopoly');
  assert.equal(room.privacy, 'open');
  assert.equal((await fetch(`${base}/api/room?code=QQQQ`)).status, 404);

  const wrong = await post('join', { code: m.code, name: 'Lost', game: 'uno' });
  assert.equal(wrong.status, 409);
  assert.equal(wrong.data.code, 'wrongGame');
  assert.equal(wrong.data.params.game, 'monopoly');

  const invite = await fetch(`${base}/?room=${m.code}`, { redirect: 'manual' });
  assert.equal(invite.status, 302);
  assert.equal(invite.headers.get('location'), `/monopoly/?room=${m.code}`);
  mc.close();
  uc.close();
  await post('action', { ...m, action: 'leave' });
  await post('action', { ...u, action: 'leave' });
});

test('monopoly: bots play their turns, you play yours', { timeout: 180000 }, async () => {
  TIMINGS.botScale = 0.04;
  try {
  const host = (await post('create', { name: 'Mo', game: 'monopoly' })).data;
  const hc = listen(host);
  await hc.waitFor(s => s.members.length === 1);
  const act = (action, extra = {}) => post('action', { code: host.code, token: host.token, action, ...extra });
  assert.equal((await act('start')).status, 400); // alone
  await act('addBot');
  await act('addBot');
  assert.equal((await act('settings', { settings: { startCash: 2000, timeLimit: 0, evil: 1 } })).status, 200);
  const lobby = await hc.waitFor(s => s.members.length === 3 && s.settings.startCash === 2000);
  assert.equal(lobby.settings.evil, undefined);
  assert.equal((await act('start')).status, 200);
  const started = await hc.waitFor(s => s.game);
  assert.equal(started.game.players.length, 3);
  assert.equal(started.game.players[0].cash, 2000);
  assert.ok(hc.chats.some(c => c.code === 'monoOn'));

  // play a few of our own turns; bots must keep the game moving in between
  // (auctions can run a while: every bid restarts their clock)
  let mine = 0;
  let lastSeq = -1;
  let quiet = 0;
  // bots pause between moves so people can follow, so this takes a while
  const until = Date.now() + 150000;
  while (Date.now() < until && mine < 2) {
    await sleep(100);
    const g = hc.latest.game;
    if (g.phase !== 'play') break;
    const seq = g.events.at(-1).seq;
    quiet = seq === lastSeq ? quiet + 1 : 0;
    lastSeq = seq;
    assert.ok(quiet < 250, `game stalled: ${JSON.stringify({ actor: g.actor, step: g.step, debt: g.debt, auction: g.auction })}`);
    let r = null;
    if (g.trade?.to === host.id) r = await act('tradeAnswer', { accept: false });
    else if (g.auction && !g.auction.out.includes(host.id)) r = await act('passAuction');
    else if (g.debt?.player === host.id) r = await act('bankrupt');
    else if (g.canRoll) r = await act('roll');
    else if (g.canBuy) r = await act('buy');
    else if (g.canDecline) r = await act('decline');
    else if (g.canEnd) { r = await act('endTurn'); mine++; }
    // a state from just before our move can still be the latest one: wait for news
    if (r) { assert.equal(r.status, 200, JSON.stringify(r.data)); await hc.waitFor(x => x.game.events.at(-1).seq !== seq, 20000); }
  }
  const last = hc.latest.game;
  assert.ok(last.phase !== 'play' || mine === 2, `only played ${mine} turns`);
  assert.ok(last.events.some(e => e.type === 'turn' && e.player !== host.id), 'bots took turns');
  const bad = await act('build', { square: 39 });
  assert.equal(bad.status, 400);
  hc.close();
  } finally { TIMINGS.botScale = 1; }
});

test('info reports the port, iceServers, and PWA assets are served', async () => {
  const res = await fetch(`${base}/api/info`);
  const data = await res.json();
  assert.equal(data.port, server.address().port);
  assert.ok(Array.isArray(data.addresses));
  assert.ok(Array.isArray(data.iceServers) && data.iceServers.length >= 1);
  assert.equal((await (await fetch(`${base}/healthz`)).text()), 'ok');
  const manifest = await fetch(`${base}/shared/manifest.webmanifest`);
  assert.equal(manifest.status, 200);
  assert.match(manifest.headers.get('content-type'), /manifest\+json/);
  assert.equal((await manifest.json()).name, 'Game Night');
  const iconRes = await fetch(`${base}/shared/icon.svg`);
  assert.equal(iconRes.status, 200);
  assert.match(iconRes.headers.get('content-type'), /svg/);
});

test('full flow: create, join, bot, play to the end', { timeout: 120000 }, async () => {
  TIMINGS.botScale = 0.05;
  try {
  const host = (await post('create', { name: 'Khalil' })).data;
  assert.match(host.code, /^[A-Z]{4}$/);
  const friend = (await post('join', { code: host.code.toLowerCase(), name: 'Khalil' })).data;
  assert.ok(friend.token);

  const bad = await post('join', { code: 'ZZZZ', name: 'x' });
  assert.equal(bad.status, 404);

  const hc = listen(host);
  const fc = listen(friend);
  const lobby = await fc.waitFor(s => s.members.length === 2 && s.members.every(m => m.connected));
  assert.equal(lobby.game, null);
  assert.deepEqual(lobby.members.map(m => m.name).sort(), ['Khalil', 'Khalil 2']);
  assert.equal(lobby.minPlayers, 2);
  assert.equal(lobby.maxPlayers, 10);

  // only the host may change rules / start
  assert.equal((await post('action', { ...friend, action: 'start' })).status, 400);
  assert.equal((await post('action', { ...host, action: 'settings', settings: { targetScore: 0, startCards: 5, stacking: true } })).status, 200);
  await hc.waitFor(s => s.settings.startCards === 5 && s.settings.stacking);
  assert.equal((await post('action', { ...host, action: 'addBot' })).status, 200);
  await hc.waitFor(s => s.members.length === 3);

  // rejoining with the same token keeps your seat
  const again = (await post('join', { code: host.code, name: 'whatever', token: friend.token })).data;
  assert.equal(again.id, friend.id);

  assert.equal((await post('action', { ...host, action: 'start' })).status, 200);
  const started = await hc.waitFor(s => s.game && s.game.phase === 'play');
  assert.equal(started.game.hand.length >= 5, true);
  assert.equal(started.game.players.length, 3);

  // hands are private
  const fstate = await fc.waitFor(s => s.game);
  const hostIds = new Set(started.game.hand.map(c => c.id));
  assert.ok(fstate.game.hand.every(c => !hostIds.has(c.id)));

  // chat goes to everyone
  await post('action', { ...friend, action: 'chat', text: 'gg <b>ez</b>' });
  await sleep(200);
  assert.ok(hc.chats.some(m => m.text === 'gg <b>ez</b>' && m.name === 'Khalil 2'));

  // play out the game: humans act with a naive strategy, the bot plays itself
  const sessions = { [host.id]: host, [friend.id]: friend };
  const clients = { [host.id]: hc, [friend.id]: fc };
  let moves = 0;
  for (;;) {
    const s = hc.latest;
    if (s.game.phase !== 'play') break;
    const cur = s.game.current;
    if (!sessions[cur]) { await sleep(100); continue; }
    const view = clients[cur].latest.game;
    if (view.current !== cur) { await sleep(30); continue; }
    let seq = view.events.at(-1)?.seq;
    let res;
    if (view.playable.length) {
      const card = view.hand.find(c => c.id === view.playable[0]);
      if (view.hand.length === 2 && !view.safe) {
        await post('action', { ...sessions[cur], action: 'uno' });
        seq = (await clients[cur].waitFor(st => st.game.events.some(e => e.type === 'uno' && e.seq > seq))).game.events.at(-1).seq;
      }
      res = await post('action', { ...sessions[cur], action: 'play', cardId: card.id, color: 'red' });
    } else if (view.canPass) {
      res = await post('action', { ...sessions[cur], action: 'pass' });
    } else {
      res = await post('action', { ...sessions[cur], action: 'draw' });
    }
    assert.equal(res.status, 200, JSON.stringify(res.data));
    await clients[cur].waitFor(st => st.game && st.game.events.at(-1)?.seq !== seq);
    assert.ok(++moves < 2000, 'game should end');
  }
  const final = await hc.waitFor(s => s.game.phase === 'gameOver');
  assert.ok(final.game.roundResult.winner);

  // back to lobby, then leaving hands host over / destroys the room
  assert.equal((await post('action', { ...host, action: 'lobby' })).status, 200);
  await fc.waitFor(s => s.game === null);
  await post('action', { ...host, action: 'leave' });
  const after = await fc.waitFor(s => s.hostId === friend.id);
  assert.equal(after.members.length, 2);
  await post('action', { ...friend, action: 'leave' });
  assert.equal(rooms.has(host.code), false);
  hc.close();
  fc.close();
  } finally { TIMINGS.botScale = 1; }
});

test('autopilot covers a disconnected player', { timeout: 30000 }, async () => {
  const a = (await post('create', { name: 'A' })).data;
  const b = (await post('join', { code: a.code, name: 'B' })).data;
  const ac = listen(a);
  const bc = listen(b);
  await ac.waitFor(s => s.members.length === 2 && s.members.every(m => m.connected));
  await post('action', { ...a, action: 'settings', settings: { turnTimer: 1 } });
  await post('action', { ...a, action: 'start' });
  const s0 = await ac.waitFor(s => s.game && s.game.phase === 'play');
  const firstSeq = s0.game.events.at(-1).seq;
  // nobody moves: the 1-second turn timer must make progress on its own
  await ac.waitFor(s => s.game.events.some(e => e.type === 'timeout' && e.seq > firstSeq), 10000);
  ac.close();
  bc.close();
  await post('action', { ...a, action: 'lobby' });
  await post('action', { ...a, action: 'leave' });
});

test('the host can pause: no timer runs out, no move goes through, and the clock picks up after', { timeout: 30000 }, async () => {
  const { host, guest, hc } = await pair();
  const gc = listen(guest);
  await post('action', { ...host, action: 'settings', settings: { turnTimer: 2 } });
  await post('action', { ...host, action: 'start' });
  const s0 = await hc.waitFor(s => s.game && s.game.phase === 'play');
  // only the host may pause
  assert.equal((await post('action', { ...guest, action: 'pause', on: true })).data.code, 'hostOnly');
  assert.equal((await post('action', { ...host, action: 'pause', on: true })).status, 200);
  const sp = await hc.waitFor(s => s.paused);
  assert.equal(sp.paused.by, host.id);
  // moves are held back while paused
  const cur = s0.game.current === host.id ? host : guest;
  assert.equal((await post('action', { ...cur, action: 'draw' })).data.code, 'paused');
  // well past the 2-second turn timer: nothing happened
  await sleep(3000);
  assert.ok(!hc.latest.game.events.some(e => e.type === 'timeout'));
  assert.equal((await post('action', { ...host, action: 'pause', on: false })).status, 200);
  const sr = await hc.waitFor(s => !s.paused);
  // the turn's clock moved on by the pause, so the turn isn't already over
  assert.ok(sr.game.turnStartedAt >= s0.game.turnStartedAt + 2900);
  await hc.waitFor(s => s.game.events.some(e => e.type === 'timeout'), 8000);
  assert.ok(hc.chats.some(m => m.code === 'paused') && hc.chats.some(m => m.code === 'resumed'));
  hc.close();
  gc.close();
  await post('action', { ...host, action: 'lobby' });
  await post('action', { ...guest, action: 'leave' });
  await post('action', { ...host, action: 'leave' });
});

test('a blank card played through the server keeps the effect and the player picked', { timeout: 30000 }, async () => {
  const { host, guest, hc } = await pair();
  await post('action', { ...host, action: 'settings', settings: { blank: true, blankRule: 0 } });
  await post('action', { ...host, action: 'start' });
  await hc.waitFor(s => s.game && s.game.phase === 'play');
  const g = rooms.get(host.code).game;
  g.hands[host.id].push({ id: 7001, color: 'wild', value: 'blank' }, { id: 7002, color: 'red', value: '1' });
  g.turn = g.players.indexOf(host.id);
  g.pending = { count: 0, type: null };
  g.challenge = null;
  g.drawn = null;
  const before = g.hands[guest.id].length;
  const r = await post('action', { ...host, action: 'play', cardIds: [7001], color: 'red', blank: 'draw20', target: guest.id });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(g.hands[guest.id].length, before + 20);
  assert.ok(g.events.some(e => e.type === 'blank' && e.effect === 'draw20' && e.target === guest.id));
  hc.close();
  await post('action', { ...host, action: 'lobby' });
  await post('action', { ...guest, action: 'leave' });
  await post('action', { ...host, action: 'leave' });
});

test('long polling: held polls get updates as they happen, and a stop marks you away', { timeout: 30000 }, async () => {
  const host = (await post('create', { name: 'Poller' })).data;
  const { ticket } = (await post('ticket', host)).data;
  const poll = async cid => (await post('poll', cid ? { cid } : { ticket })).data;

  const first = await poll();
  assert.ok(first.cid);
  assert.deepEqual(first.messages.map(m => m.type).slice(0, 2), ['chatHistory', 'state']);
  assert.equal(first.messages.find(m => m.type === 'state').state.members[0].connected, true);

  // a held poll answers as soon as something changes
  const held = poll(first.cid);
  await sleep(300);
  const t0 = Date.now();
  await post('action', { code: host.code, token: host.token, action: 'addBot' });
  const next = await held;
  assert.ok(Date.now() - t0 < 1000);
  assert.equal(next.messages.filter(m => m.type === 'state').pop().state.members.length, 2);

  await post('action', { code: host.code, token: host.token, action: 'leave' });
  const last = await poll(first.cid);
  assert.ok(last.messages.some(m => m.type === 'kicked'));
});

test('a polling browser that stops polling is gone, not "connected" for ever', async () => {
  const { host, guest, hc } = await pair();
  const { ticket } = (await post('ticket', guest)).data;
  const res = await post('poll', { ticket });
  const { cid } = res.data;
  const state = await hc.waitFor(s => s.members.length === 2 && s.members.every(m => m.connected));
  assert.equal(state.members.find(m => m.id === guest.id).connected, true);
  // twelve seconds without a poll (a closed tab, a lost signal): swept like a hang-up
  sweep(Date.now() + 13e3);
  const gone = await hc.waitFor(s => !s.members.find(m => m.id === guest.id).connected);
  assert.equal(gone.members.find(m => m.id === guest.id).connected, false);
  // and the old connection is worth nothing anymore
  const stale = await post('poll', { cid });
  assert.equal(stale.status, 404);
  await post('action', { ...guest, action: 'leave' });
  await post('action', { ...host, action: 'leave' });
});

test('voice chat: who is in it shows in the room, and setup messages reach only their target', async () => {
  const { data: a } = await post('create', { name: 'Ann' });
  const { data: b } = await post('join', { code: a.code, name: 'Ben' });
  const { data: c } = await post('join', { code: a.code, name: 'Cid' });
  const la = listen(a); const lb = listen(b); const lc = listen(c);
  await lb.waitFor(s => s.members.length === 3 && s.members.every(m => m.connected));

  const signal = (from, extra) => post('action', { code: from.code, token: from.token, action: 'signal', ...extra });
  // nothing to set up for someone who isn't in the voice chat
  assert.equal((await signal(a, { target: b.id, data: { sdp: { type: 'offer', sdp: 'v=0' } } })).status, 400);

  await post('action', { code: a.code, token: a.token, action: 'voice', on: true, muted: true });
  const s = await lb.waitFor(st => st.members.find(m => m.id === a.id).voice);
  assert.equal(s.members.find(m => m.id === a.id).voiceMuted, true);

  const offer = { sdp: { type: 'offer', sdp: 'v=0' } };
  await signal(a, { target: b.id, data: offer });
  await sleep(150);
  assert.deepEqual(lb.signals.map(m => [m.from, m.data]), [[a.id, offer]]);
  assert.equal(lc.signals.length, 0);
  assert.equal((await signal(a, { target: 'nobody', data: offer })).status, 400);
  // a message the size of a request body is not a connection setup
  assert.equal((await signal(a, { target: b.id, data: { sdp: 'x'.repeat(9000) } })).status, 400);
  // and neither is a new "offer" every few milliseconds
  let last;
  for (let i = 0; i < 10; i++) last = await signal(a, { target: b.id, data: { sdp: { type: 'offer', sdp: `v=${i}` } } });
  assert.equal(last.status, 429);
  assert.ok(lb.signals.length <= 9);

  // dropping off takes you out of the voice chat
  la.close();
  await lb.waitFor(st => !st.members.find(m => m.id === a.id).connected);
  assert.equal(lb.latest.members.find(m => m.id === a.id).voice, false);
  lb.close(); lc.close();
  await post('action', { ...b, action: 'leave' });
  await post('action', { ...c, action: 'leave' });
});

// ---------------- who may join ----------------

test('a locked room: the 4-digit code at the door, or the invite link', { timeout: 30000 }, async () => {
  const mine = dev();
  assert.equal((await post('create', { name: 'H', privacy: 'locked' })).status, 400);       // no code given
  assert.equal((await post('create', { name: 'H', privacy: 'locked', pin: '12' })).status, 400);
  assert.equal((await post('create', { name: 'H', privacy: 'secret' })).status, 400);
  const host = (await post('create', { name: 'H', privacy: 'locked', pin: '1234', device: mine })).data;
  const hc = listen(host);
  const state = await hc.waitFor(s => s.privacy === 'locked');
  const key = state.inviteKey;
  assert.match(key, /^[0-9a-f]{18}$/);
  assert.equal(state.requests.length, 0);

  // private: the hub doesn't list it
  assert.ok(!(await get('/api/rooms')).rooms.some(r => r.code === host.code));
  assert.equal((await get(`/api/room?code=${host.code}`)).privacy, 'locked');
  // the key is the host's to hand out
  assert.equal(state.inviteKey, key);

  const knock = extra => post('join', { code: host.code, name: 'Sam', ...extra });
  // no code, a wrong code
  let r = await knock({ device: dev() });
  assert.equal(r.status, 403);
  assert.equal(r.data.code, 'needPin');
  r = await knock({ pin: '0000', device: dev() });
  assert.equal(r.data.code, 'badPin');
  // guessing runs out: per browser, and then for the room as a whole
  const guesser = dev();
  const answers = [];
  for (let i = 0; i < 10; i++) answers.push((await knock({ pin: String(i).padStart(4, '0'), device: guesser })).status);
  assert.equal(answers.filter(s => s === 403).length, 8);
  assert.equal(answers.filter(s => s === 429).length, 2);
  // the right code still works for someone who has it
  const sam = (await knock({ pin: '1234', device: dev() })).data;
  assert.equal(sam.game, 'uno');
  // so does the invite link, without any code
  const kim = (await knock({ key, device: dev() })).data;
  assert.ok(kim.token);
  // a key that isn't the room's is no key
  r = await knock({ key: 'f'.repeat(18), device: dev() });
  assert.equal(r.data.code, 'needPin');
  await hc.waitFor(s => s.members.length === 3);

  // the link in the browser: /?room=CODE&k=KEY lands on the game with the key kept
  const invite = await fetch(`${base}/?room=${host.code}&k=${key}`, { redirect: 'manual' });
  assert.equal(invite.headers.get('location'), `/uno/?room=${host.code}&k=${key}`);
  const junk = await fetch(`${base}/?room=${host.code}&k=${encodeURIComponent('a\r\nSet-Cookie: x=1')}`, { redirect: 'manual' });
  assert.equal(junk.headers.get('location'), `/uno/?room=${host.code}`);

  // only the host changes who may join; a new code means a new link
  assert.equal((await post('action', { ...sam, action: 'privacy', privacy: 'open' })).status, 400);
  r = await post('action', { ...host, action: 'privacy', privacy: 'nonsense' });
  assert.equal(r.status, 400);
  assert.equal((await post('action', { ...host, action: 'privacy', privacy: 'locked' })).status, 200); // same code: same link
  assert.equal((await hc.waitFor(s => s.inviteKey)).inviteKey, key);
  await post('action', { ...host, action: 'privacy', privacy: 'locked', pin: '4321' });
  assert.notEqual((await hc.waitFor(s => s.inviteKey !== key)).inviteKey, key);
  r = await knock({ key, device: dev() });
  assert.equal(r.data.code, 'needPin');   // the old link died with the old code
  // non-hosts never see the key
  const sc = listen(sam);
  assert.equal((await sc.waitFor(s => s.me === sam.id)).inviteKey, null);
  sc.close();
  // opened up: listed, and anyone walks in
  await post('action', { ...host, action: 'privacy', privacy: 'open' });
  await hc.waitFor(s => s.privacy === 'open');
  assert.ok((await get('/api/rooms')).rooms.some(r => r.code === host.code && r.privacy === 'open'));
  assert.equal((await knock({ device: dev() })).status, 200);
  await post('action', { ...host, action: 'leave' });
});

test('asking to join: the host lets each person in, or not', { timeout: 30000 }, async () => {
  const host = (await post('create', { name: 'Host', privacy: 'approval', device: dev() })).data;
  const hc = listen(host);
  await hc.waitFor(s => s.privacy === 'approval');
  const room = rooms.get(host.code);
  // a room you can ask to join is listed, so people can find it
  assert.ok((await get('/api/rooms')).rooms.some(r => r.code === host.code && r.privacy === 'approval'));

  const ask = (name, device) => post('join', { code: host.code, name, device });
  let answered = new Set();
  // the next request the host sees (never a state that still shows one we answered)
  const nextRequest = () => hc.waitFor(s => s.requests.some(r => !answered.has(r.id))).then(s => s.requests.find(r => !answered.has(r.id)));
  const turnAway = async device => {
    const asking = ask('Sam', device);
    const seen = await nextRequest();
    answered.add(seen.id);
    await post('action', { ...host, action: 'request', target: seen.id, accept: false });
    return (await asking).data;
  };
  const sam = dev();
  assert.deepEqual(await turnAway(sam), { declined: true });
  // a no counts: the same browser has to wait before it may ask again, longer each time
  assert.equal((await ask('Sam', sam)).data.code, 'askCooldown');
  room.noes.get(sam).until = Date.now() - 1;   // (a minute goes by)
  assert.deepEqual(await turnAway(sam), { declined: true });
  room.noes.get(sam).until = Date.now() - 1;
  assert.deepEqual(await turnAway(sam), { declined: true });
  assert.equal(room.noes.get(sam).until, Infinity);   // three times is enough

  const letIn = async name => {
    const asking = ask(name, dev());
    const seen = await nextRequest();
    answered.add(seen.id);
    assert.equal(seen.name, name);
    await post('action', { ...host, action: 'request', target: seen.id, accept: true });
    return (await asking).data;
  };
  const mo = await letIn('Mo');
  assert.equal(mo.game, 'uno');
  assert.ok(mo.token);
  const state = await hc.waitFor(s => s.members.length === 2);
  assert.equal(state.requests.length, 0);
  assert.ok(hc.chats.some(m => m.code === 'joined' && m.params.name === 'Mo'));
  const mc = listen(mo);
  await mc.waitFor(() => true);

  // only the host answers, and only a request that is still waiting
  let asking = ask('Pat', dev());
  const pat = await nextRequest();
  answered.add(pat.id);
  assert.equal((await post('action', { ...mo, action: 'request', target: pat.id, accept: true })).status, 400);
  assert.equal((await post('action', { ...host, action: 'request', target: 'nobody', accept: true })).status, 400);
  await post('action', { ...host, action: 'request', target: pat.id, accept: true });
  assert.ok((await asking).data.token);
  // a second tap on it changes nothing and complains about nothing
  assert.equal((await post('action', { ...host, action: 'request', target: pat.id, accept: true })).status, 200);

  // someone who asks and walks off is forgotten: nobody keeps their request waiting
  asking = ask('Ash', dev());
  asking.catch(() => {});
  const ash = await nextRequest();
  answered.add(ash.id);
  sweep(Date.now() + 40e3);
  assert.equal(room.requests.size, 0);
  // and the host's screen hears of it
  await hc.waitFor(s => s.requests.length === 0);
  // opening the room up answers whoever is still asking
  asking = ask('Bo', dev());
  answered.add((await nextRequest()).id);
  await post('action', { ...host, action: 'privacy', privacy: 'open' });
  assert.deepEqual((await asking).data, { declined: true, reason: 'privacy' });

  // nobody answers for a while: the browser is told so, and may keep waiting or give up
  const saved = TIMINGS.hold;
  TIMINGS.hold = 150;
  try {
    await post('action', { ...host, action: 'privacy', privacy: 'approval' });
    await hc.waitFor(s => s.privacy === 'approval');
    asking = ask('Kim', dev());
    const kim = await nextRequest();
    answered.add(kim.id);
    const waiting = await asking;
    assert.equal(waiting.data.pending, true);
    const { request } = waiting.data;
    assert.equal(typeof request, 'string');
    // keeps waiting: the same request, held again
    asking = post('join', { code: host.code, request });
    await sleep(100);
    // ...or takes it back: the host's list loses it at once
    assert.deepEqual((await post('join', { code: host.code, request, cancel: true })).data, { cancelled: true });
    assert.deepEqual((await asking).data, { cancelled: true });
    await hc.waitFor(s => s.requests.length === 0);
    assert.equal([...room.requests.values()].filter(r => !r.decision).length, 0);   // (an answer is kept a moment for a late poll)
    // an unknown or spent request token is nothing to wait on
    assert.equal((await post('join', { code: host.code, request })).status, 404);
    assert.equal((await post('join', { code: host.code, request: 'nonsense' })).status, 404);

    TIMINGS.hold = 1000;
    // giving up during the very first request, before there is a token to give back: the
    // browser's own id says whose it is, and the host's list loses it at once
    const liv = dev();
    asking = ask('Liv', liv);
    const livReq = await nextRequest();
    answered.add(livReq.id);
    assert.deepEqual((await post('join', { code: host.code, device: liv, cancel: true })).data, { cancelled: true });
    assert.deepEqual((await asking).data, { cancelled: true });
    await hc.waitFor(s => s.requests.length === 0);
    // another browser's giving up leaves someone else's request alone
    asking = ask('Nat', dev());
    const nat = await nextRequest();
    answered.add(nat.id);
    await post('join', { code: host.code, device: liv, cancel: true });
    await post('action', { ...host, action: 'request', target: nat.id, accept: false });
    assert.deepEqual((await asking).data, { declined: true });
    // a tab closed during the first request takes its request with it
    const tab = new AbortController();
    const closed = fetch(`${base}/api/join`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: host.code, name: 'Tab', device: dev() }), signal: tab.signal,
    }).catch(() => {});
    const tabReq = await nextRequest();
    answered.add(tabReq.id);
    tab.abort();
    await hc.waitFor(s => s.requests.length === 0);
    await closed;
  } finally {
    TIMINGS.hold = saved;
  }
  mc.close();
  await post('action', { ...host, action: 'leave' });
});


test('the log says someone is back from the second time on, not for a reload in a moment', async () => {
  const { host, guest, hc } = await pair();
  const gm = rooms.get(host.code).members.get(guest.id);
  const said = () => hc.chats.filter(m => m.code === 'connected' && m.params.name === 'Guest').length;
  const settled = async () => { for (let i = 0; i < 40; i++) await sleep(25); };
  let gc = listen(guest);
  await gc.waitFor(() => true);
  await settled();
  assert.equal(said(), 0, 'arriving for the first time is not "back"');
  const away = () => hc.waitFor(s => s.members.some(m => m.id === guest.id && !m.connected));
  const here = () => hc.waitFor(s => s.members.some(m => m.id === guest.id && m.connected));
  gc.close();
  await away();
  gc = listen(guest);
  await here();
  await settled();
  assert.equal(said(), 0, 'a line cut for a moment is not "back"');
  gc.close();
  await away();
  gm.disconnectedAt = Date.now() - 5000;   // (a few seconds go by)
  gc = listen(guest);
  await here();
  await settled();
  assert.equal(said(), 1);
  gc.close();
  await post('action', { ...host, action: 'leave' });
});

test('guessing a session token is asked to slow down, like any other flood', async () => {
  const host = (await post('create', { name: 'Guess', device: dev() })).data;
  // (whatever earlier tests left in this minute's count is theirs: start from a clean slate)
  const forget = () => { for (const k of [...limiter.hits.keys()]) if (k.startsWith('authfail|')) limiter.hits.delete(k); };
  forget();
  const statuses = [];
  for (let i = 1; i <= 130; i++) {
    statuses.push((await post('action', { code: host.code, token: (i * 7919).toString(16).padStart(32, '0'), action: 'chat', text: 'hi' })).status);
  }
  const first = statuses.indexOf(429);
  assert.ok(first >= 100, `slowed down at ${first}`);
  assert.ok(statuses.slice(0, first).every(s => s === 404), 'before that: not found, every time');
  assert.ok(statuses.slice(first).every(s => s === 429), 'after that: asked to wait, every time');
  // the real session is untouched by it
  assert.equal((await post('action', { ...host, action: 'chat', text: 'mine' })).status, 200);
  forget();
  await post('action', { ...host, action: 'leave' });
});

test('a code that was tried too often is locked until the host sets a new one', async () => {
  const host = (await post('create', { name: 'Host', privacy: 'locked', pin: '2468', device: dev() })).data;
  const hc = listen(host);
  const key = (await hc.waitFor(s => s.inviteKey)).inviteKey;
  const room = rooms.get(host.code);
  room.pinFails = [];
  room.pinFailsAll = PIN_MAX_FAILS - 1;   // (199 wrong ones went before)
  const knock = pin => post('join', { code: host.code, name: 'Try', device: dev(), pin });
  assert.equal((await knock('0000')).data.code, 'badPin');   // the last wrong one is still only wrong
  const state = await hc.waitFor(s => s.pinDead === true);
  assert.equal(state.pin, '2468');   // the host still has it
  assert.ok(hc.chats.some(m => m.code === 'pinDead'), 'the host is told');
  assert.equal((await knock('2468')).data.code, 'pinDead');   // from now on even the right one waits
  assert.equal((await knock('0000')).data.code, 'pinDead');
  // the invite link is another door, and a new code opens this one again
  const link = (await post('join', { code: host.code, name: 'Link', device: dev(), key })).data;
  assert.ok(link.token);
  await post('action', { ...link, action: 'leave' });
  await post('action', { ...host, action: 'privacy', privacy: 'locked', pin: '1357' });
  assert.equal((await hc.waitFor(s => s.pinDead === false)).pin, '1357');
  assert.equal((await knock('1357')).status, 200);
  hc.close();
  await post('action', { ...host, action: 'leave' });
});

test('someone who keeps asking under new names is stopped as a whole address', async () => {
  const host = (await post('create', { name: 'Host', privacy: 'approval', device: dev() })).data;
  const hc = listen(host);
  await hc.waitFor(s => s.privacy === 'approval');
  const answered = new Set();
  const turnAway = async name => {
    const asking = post('join', { code: host.code, name, device: dev() });
    const seen = await hc.waitFor(s => s.requests.some(r => !answered.has(r.id)));
    const req = seen.requests.find(r => !answered.has(r.id));
    answered.add(req.id);
    await post('action', { ...host, action: 'request', target: req.id, accept: false });
    return (await asking).data;
  };
  for (let i = 1; i < TURNED_AWAY_MAX; i++) assert.deepEqual(await turnAway(`Nag${i}`), { declined: true });
  // each one was a new "browser": the sixth is one too many from one address
  assert.deepEqual(await turnAway('Nag6'), { declined: true });
  const next = await post('join', { code: host.code, name: 'Nag7', device: dev() });
  assert.equal(next.data.code, 'askCooldown');
  assert.equal((await hc.waitFor(() => true, 50).catch(() => null)) && hc.latest.requests.length, 0, 'never listed');
  // (half an hour goes by)
  const room = rooms.get(host.code);
  for (const no of room.noes.values()) no.until = Date.now() - 1;
  assert.equal((await turnAway('Later')).declined, true);
  hc.close();
  await post('action', { ...host, action: 'leave' });
});

test('a kick keeps that browser out of the room for a while', async () => {
  const { host, guest, hc } = await pair();
  const guestDevice = dev();
  const other = (await post('join', { code: host.code, name: 'Other', device: guestDevice })).data;
  await hc.waitFor(s => s.members.length === 3);
  await post('action', { ...host, action: 'kick', target: other.id });
  // the seat is gone, and the same browser can't just walk back in
  assert.equal((await post('check', other)).status, 404);
  const back = await post('join', { code: host.code, name: 'Other', device: guestDevice });
  assert.equal(back.status, 403);
  assert.equal(back.data.code, 'kicked');
  // ...until the kick has expired
  const room = rooms.get(host.code);
  room.blocked.set(guestDevice, Date.now() - 1);
  assert.equal((await post('join', { code: host.code, name: 'Other', device: guestDevice })).status, 200);
  // you can't kick yourself, and a guest can't kick
  assert.equal((await post('action', { ...host, action: 'kick', target: host.id })).status, 400);
  assert.equal((await post('action', { ...guest, action: 'kick', target: host.id })).status, 400);
  await post('action', { ...host, action: 'leave' });
});

// The test server listens on loopback, so it trusts X-Forwarded-For like it would a local tunnel.
async function postFrom(addressHeader, path, body) {
  const res = await fetch(`${base}/api/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': addressHeader },
    body: JSON.stringify(body),
  });
  return { status: res.status, data: await res.json() };
}

test('a name every object has is not a game', async () => {
  for (const game of ['__proto__', 'constructor', 'toString', 'hasOwnProperty']) {
    const r = await post('create', { game, name: 'X', device: dev() });
    assert.equal(r.status, 400, game);
    assert.equal(r.data.code, 'unknownGame');
  }
});

test('only the address the proxy wrote counts, not one the client put in front of it', () => {
  const { clientIp } = require('../lib/guard');
  const req = xff => ({ socket: { remoteAddress: '127.0.0.1' }, headers: { 'x-forwarded-for': xff } });
  assert.equal(clientIp(req('6.6.6.6, 203.0.113.7'), true), '203.0.113.7');
  assert.equal(clientIp(req('203.0.113.7'), true), '203.0.113.7');
  assert.equal(clientIp(req('6.6.6.6, 203.0.113.7, 10.0.0.1'), true, 2), '203.0.113.7');
  assert.equal(clientIp(req('not-an-ip'), true), '127.0.0.1');
  assert.equal(clientIp(req('203.0.113.7'), false), '127.0.0.1');
});

test('kicked from a room with a code: a new browser on the same address stays out too', async () => {
  const host = (await postFrom('198.51.100.1', 'create', { name: 'Host', device: dev(), privacy: 'locked', pin: '4821' })).data;
  const hc = listen(host);
  const { inviteKey } = await hc.waitFor(s => s.inviteKey);
  const guest = (await postFrom('198.51.100.2', 'join', { code: host.code, name: 'Guest', device: dev(), key: inviteKey })).data;
  await hc.waitFor(s => s.members.length === 2);
  await postFrom('198.51.100.1', 'action', { ...host, action: 'kick', target: guest.id });
  // same address, fresh browser id, invite link still in hand: kept out, even with a made-up address in front
  for (const from of ['198.51.100.2', '6.6.6.6, 198.51.100.2']) {
    const back = await postFrom(from, 'join', { code: host.code, name: 'Guest', device: dev(), key: inviteKey });
    assert.equal(back.status, 403);
    assert.equal(back.data.code, 'kicked');
  }
  // someone else with the link still gets in
  assert.equal((await postFrom('198.51.100.3', 'join', { code: host.code, name: 'Friend', device: dev(), key: inviteKey })).status, 200);
  hc.close();
  await postFrom('198.51.100.1', 'action', { ...host, action: 'leave' });
});

test('names can\'t hide characters, copy someone, or get cut in half', async () => {
  const host = (await post('create', { name: 'A\u202eB\u200bC', device: dev() })).data;
  const hc = listen(host);
  const first = await hc.waitFor(() => true);
  assert.equal(first.members[0].name, 'ABC');
  await post('join', { code: host.code, name: 'ABC', device: dev() });              // same name: told apart
  const guest = (await post('join', { code: host.code, name: '\u200bABC', device: dev() })).data;
  const state = await hc.waitFor(s => s.members.length === 3);
  assert.deepEqual(state.members.map(m => m.name), ['ABC', 'ABC 2', 'ABC 3']);
  await post('join', { code: host.code, name: '😀'.repeat(20), device: dev() });
  const four = await hc.waitFor(s => s.members.length === 4);
  assert.equal([...four.members[3].name].length, 16);   // whole characters only
  // fillers and selectors that show nothing: gone; only marks left: not a name
  for (const [given, shown] of [['x\u034fy', 'xy'], ['\u3164\u3164', 'Player'], ['\u0301\u0301', 'Player'], ['A\ufe0f', 'A'], ['ABC\ufe0f', 'ABC 4'], ['K\u00adhalil', 'Khalil'], ['\u{1F1EB}\u{1F1F7}', '\u{1F1EB}\u{1F1F7}']]) {
    const r = await post('join', { code: host.code, name: given, device: dev() });
    const state = await hc.waitFor(s => s.members.some(m => m.id === r.data.id));
    assert.equal(state.members.find(m => m.id === r.data.id).name, shown, JSON.stringify(given));
    await post('action', { ...r.data, action: 'leave' });
    await hc.waitFor(s => s.members.length === 4);
  }
  // and nothing in the state is a secret
  const text = JSON.stringify(four);
  for (const m of [host, guest]) assert.ok(!text.includes(m.token));
  await post('action', { ...host, action: 'leave' });
});

test('a body that is too large is answered so, and the connection stays usable', async () => {
  const big = await fetch(`${base}/api/create`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"name":"' + 'x'.repeat(70000) + '"}' });
  assert.equal(big.status, 413);
  assert.deepEqual((await big.json()).code, 'requestTooLarge');
  // (far too large, in many pieces)
  const huge = await fetch(`${base}/api/create`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"name":"' + 'x'.repeat(1000000) + '"}', duplex: 'half' }).catch(err => ({ status: 0, err }));
  assert.ok(huge.status === 413 || huge.status === 0, String(huge.status || huge.err?.message));
  const after = await post('create', { name: 'Fine', device: dev() });
  assert.equal(after.status, 200);
  await post('action', { ...after.data, action: 'leave' });
});

test('too much too fast is asked to slow down', { timeout: 30000 }, async () => {
  const { host, guest, hc } = await pair();
  // chat
  const chat = text => post('action', { ...guest, action: 'chat', text });
  for (let i = 0; i < 6; i++) assert.equal((await chat(`hi ${i}`)).status, 200);
  const seventh = await chat('hi again');
  assert.equal(seventh.status, 429);
  assert.equal(seventh.data.code, 'rateLimited');
  assert.ok(seventh.data.params.retryAfter >= 1);
  assert.equal(seventh.res.headers.get('retry-after'), String(seventh.data.params.retryAfter));
  // reactions
  let last;
  for (let i = 0; i < 13; i++) last = await post('action', { ...guest, action: 'react', emoji: '🔥' });
  assert.equal(last.status, 429);
  // anything at all: a member sends at most 300 actions a minute (19 are used already)
  let sent = 20;   // (20 are used already: 7 chats and 13 reactions)
  do { last = await post('action', { ...guest, action: 'autoplay', on: sent % 2 === 0 }); } while (last.status === 200 && ++sent < 400);
  assert.equal(last.status, 429);
  assert.equal(sent, 300);
  // rooms: one browser holds a few, and only a few are made per minute
  const maker = dev();
  for (let i = 0; i < 4; i++) assert.equal((await post('create', { name: 'R', device: maker })).status, 200);
  const fifth = await post('create', { name: 'R', device: maker });
  assert.equal(fifth.status, 409);
  assert.equal(fifth.data.code, 'tooManyOwnRooms');
  const quick = dev();
  const made = [];
  for (let i = 0; i < 7; i++) made.push((await post('create', { name: 'Q', device: quick })).status);
  assert.equal(made[6], 429);
  assert.equal(limiter.retryAfter('chat', guest.id) >= 1, true);
  // the limiter itself: a window fills up for one key only
  for (let i = 0; i < 6; i++) assert.equal(limiter.allow('chat', 'tester'), true);
  assert.equal(limiter.allow('chat', 'tester'), false);
  assert.equal(limiter.allow('chat', 'someone-else'), true);
  hc.close();
  await post('action', { ...host, action: 'leave' });
  await post('action', { ...guest, action: 'leave' });
});

test('a room nobody ever opens is cleaned up quickly, a visited one stays for reconnects', async () => {
  const ghost = (await post('create', { name: 'Ghost', device: dev() })).data;
  const kept = (await post('create', { name: 'Kept', device: dev() })).data;
  const kc = listen(kept);
  await kc.waitFor(() => true);
  kc.close();
  await sleep(50);
  sweep(Date.now() + 91e3);
  assert.equal(rooms.has(ghost.code), false);
  assert.equal(rooms.has(kept.code), true);
  sweep(Date.now() + 31 * 60e3);
  assert.equal(rooms.has(kept.code), false);
});

test('voice chat caps mesh size to protect mobile browsers, and pause only shifts scheduled clocks', async () => {
  const host = (await post('create', { name: 'V0', game: 'ludo', device: dev() })).data;
  const players = [host];
  for (let i = 1; i <= MAX_VOICE; i++) {
    players.push((await post('join', { code: host.code, name: `V${i}`, device: dev() })).data);
  }
  for (let i = 0; i < MAX_VOICE; i++) {
    assert.equal((await post('action', { ...players[i], action: 'voice', on: true })).status, 200);
  }
  const extra = await post('action', { ...players[MAX_VOICE], action: 'voice', on: true });
  assert.equal(extra.status, 409);
  assert.equal(extra.data.code, 'voiceFull');
  assert.equal(extra.data.params.max, MAX_VOICE);

  // pause/resume: shifts tracked timePlans, never touches non-clock plan values
  const room = rooms.get(host.code);
  const t0 = Date.now() + 5000;
  room.plans.set('clock', t0);
  room.timePlans.add('clock');
  room.plans.set('mood', 1.15);
  room.paused = { by: host.id, at: Date.now() - 4000 };
  room.resume();
  assert.ok(room.plans.get('clock') >= t0 + 3900);
  assert.equal(room.plans.get('mood'), 1.15);

  for (const p of players) await post('action', { ...p, action: 'leave' });
});

test('new games (checkers, morpion3, undercover) run end-to-end on the hub server', async () => {
  TIMINGS.botScale = 0.04;
  try {
    // 1. Checkers: 2 players, start, make a legal move
    const ck = (await post('create', { name: 'W', game: 'checkers', device: dev() })).data;
    const ckc = listen(ck);
    await ckc.waitFor(() => true);
    await post('action', { ...ck, action: 'addBot' });
    assert.equal((await post('action', { ...ck, action: 'start' })).status, 200);
    const ckS = await ckc.waitFor(s => s.game?.phase === 'play');
    assert.equal(ckS.game.size, 10);
    assert.equal(ckS.game.counts.w, 20);
    assert.equal(ckS.game.counts.b, 20);
    const mv = ckS.game.legal[0];
    assert.equal((await post('action', { ...ck, action: 'move', fromR: mv.from[0], fromC: mv.from[1], toR: mv.to[0], toC: mv.to[1] })).status, 200);
    ckc.close();
    await post('action', { ...ck, action: 'leave' });

    // 2. 3 Pions: 2 players, start, place a pawn
    const m3 = (await post('create', { name: 'P1', game: 'morpion3', device: dev() })).data;
    const m3c = listen(m3);
    await m3c.waitFor(() => true);
    await post('action', { ...m3, action: 'addBot' });
    assert.equal((await post('action', { ...m3, action: 'start' })).status, 200);
    const m3S = await m3c.waitFor(s => s.game?.phase === 'play');
    assert.equal(m3S.game.stage, 'place');
    assert.equal((await post('action', { ...m3, action: 'place', to: 4 })).status, 200);
    m3c.close();
    await post('action', { ...m3, action: 'leave' });

    // 3. Undercover: requires 3 players, bots give clues & vote
    const uc = (await post('create', { name: 'Spy', game: 'undercover', device: dev() })).data;
    const ucc = listen(uc);
    await ucc.waitFor(() => true);
    await post('action', { ...uc, action: 'addBot' });
    assert.equal((await post('action', { ...uc, action: 'start' })).status, 400); // needs 3
    await post('action', { ...uc, action: 'addBot' });
    assert.equal((await post('action', { ...uc, action: 'start' })).status, 200);
    const ucS = await ucc.waitFor(s => s.game?.phase === 'play');
    assert.equal(ucS.game.players.length, 3);
    assert.ok(ucS.game.myWord || ucS.game.isMrWhite);
    ucc.close();
    await post('action', { ...uc, action: 'leave' });
  } finally { TIMINGS.botScale = 1; }
});
