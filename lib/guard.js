'use strict';

// What a server that strangers can reach needs, and a LAN party never missed:
// rate limits, who a request really came from behind a proxy, and constant-time secrets.

const net = require('net');
const crypto = require('crypto');

// Hits allowed per window, in milliseconds. Every window is fixed and counted per key.
const LIMITS = {
  create: [6, 60e3],         // new rooms, per device
  createIp: [40, 60e3],      // and per address (a whole classroom can share one)
  join: [30, 60e3],          // join attempts, per device
  joinIp: [400, 60e3],
  pin: [8, 60e3],            // wrong room codes, per device and room
  lookup: [120, 60e3],       // "does this room exist", per device
  authfail: [120, 60e3],      // sessions asked for that don't exist (guessing a token), per address
  read: [10000, 60e3],       // the cheap lists the hub polls, per address
  ticket: [120, 60e3],       // stream tickets, per member
  open: [400, 60e3],         // streams and polls opened, per address
  poll: [3000, 60e3],        // polls on a connection that is already open
  action: [300, 60e3],       // everything a player sends, per member
  chat: [6, 10e3],
  react: [12, 10e3],
  // voice chat setup: a new link to one person is a few dozen messages, once. A stream of
  // "offers" would make the other browser rebuild its connection over and over.
  signal: [1500, 10e3],
  signalPair: [80, 10e3],
  offer: [8, 10e3],
  privacy: [20, 60e3],
};

class RateLimiter {
  constructor(limits = LIMITS) {
    this.limits = limits;
    this.hits = new Map();
  }

  // Counts one hit for `key` and says whether it was still allowed.
  allow(name, key) {
    const [max, window] = this.limits[name];
    const now = Date.now();
    const id = `${name}|${key}`;
    let bucket = this.hits.get(id);
    if (!bucket || now >= bucket.reset) {
      if (this.hits.size > 50000) this.sweep(now);
      bucket = { n: 0, reset: now + window };
      this.hits.set(id, bucket);
    }
    return ++bucket.n <= max;
  }

  // Seconds until `key` may hit `name` again.
  retryAfter(name, key) {
    const bucket = this.hits.get(`${name}|${key}`);
    return bucket ? Math.max(1, Math.ceil((bucket.reset - Date.now()) / 1000)) : 1;
  }

  sweep(now = Date.now()) {
    for (const [id, bucket] of this.hits) if (now >= bucket.reset) this.hits.delete(id);
  }
}

const V4_IN_V6 = /^::ffff:/i;

// The address a request came from. X-Forwarded-For is only believed when it was set by a
// proxy we chose to trust (see server.js); from anyone else it is just a header.
// Each proxy appends the address it saw, so the left of the list is whatever the client
// wrote and only the right end is real: with one proxy in front the last entry, with two
// (PROXY_HOPS=2, e.g. a CDN in front of the platform's router) the one before it.
const PROXY_HOPS = Math.max(1, Number(process.env.PROXY_HOPS) || 1);
function clientIp(req, trustProxy, hops = PROXY_HOPS) {
  let ip = (req.socket.remoteAddress || '').replace(V4_IN_V6, '');
  if (trustProxy) {
    const list = String(req.headers['x-forwarded-for'] || '').split(',').map(s => s.trim()).filter(Boolean);
    const seen = (list[Math.max(0, list.length - hops)] || '').replace(V4_IN_V6, '');
    if (net.isIP(seen)) ip = seen;
  }
  return ip || 'unknown';
}

const asBytes = value => (typeof value === 'string' ? Buffer.from(value) : null);

// Do two secrets match? Compared in time that does not depend on where they differ.
function sameSecret(given, stored) {
  const a = asBytes(given);
  const b = asBytes(stored);
  return Boolean(a && b && a.length === b.length && crypto.timingSafeEqual(a, b));
}

// The name a browser was asked for (a Host header without its port).
function hostName(raw) {
  const host = String(raw || '').trim().toLowerCase();
  if (host.startsWith('[')) return host.slice(1, host.indexOf(']'));
  return host.split(':')[0];
}

module.exports = { LIMITS, RateLimiter, clientIp, sameSecret, hostName };
