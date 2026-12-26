// Everything a game page shares: the home screen, the lobby, the chat, the menu, the
// connection to the server, and who may join. A game brings its board (in a <template> called
// #game-screen) and answers a few questions; see createShell() at the bottom of this file.

import { t, has, getLang, setLang, applyStatic, onLangChange } from './i18n.js';
import { icon } from './icons.js';
import { toast, bubble, vibrate, motion, setEffects } from './fx.js';
import { qrSvg } from './qr.js';
import { createVoice } from './voice.js';
import { sfx, isMuted, setMuted } from './sound.js';
import { $, $$, sleep, esc, avatarHtml, safeColor, store, sessionStore, deviceId, confirmTap, copyText } from './util.js';

const KEY = 'gn.session';    // this tab's seat, in sessionStorage
const LAST = 'gn.last';      // the room to offer back after a reload, in localStorage
const NAME = 'gn.name';
const PRIVACY = ['open', 'locked', 'approval'];
const PRIVACY_ICON = { open: 'users', locked: 'lock', approval: 'bell' };
const STREAM_WATCHDOG_MS = 4000;   // a stream this silent is being held back by a proxy
const ASK_ROUNDS = 15;             // 15 × 20 s waiting for the host before giving up
const REACTIONS = ['😂', '😡', '😎', '🔥', '👏', '😭', '🤡', '💀', '🙏', '👀'];
const PIN_RE = /^\d{4}$/;
const KEY_RE = /^[0-9a-f]{18}$/;

// the words are marked, not written in: a change of language rewrites them with the rest of the page
const segOptions = name => PRIVACY.map(p => `<label><input type="radio" name="${name}" value="${p}"><span>${icon(PRIVACY_ICON[p])}<span data-i18n="privacy.${p}"></span></span></label>`).join('');

const barRight = () => `
  <div class="tb-right">
    <button class="btn icon ghost voice-btn" data-action="voice" type="button"></button>
    <button class="btn icon ghost chat-btn" data-action="chat" type="button" data-i18n-title="title.chat">${icon('chat')}<span class="badge hidden"></span></button>
  </div>`;

const PAGE = `
<section id="screen-home" class="screen">
  <div class="home-top">
    <a class="btn ghost sm" href="/">${icon('back')}<span data-i18n="home.allGames"></span></a>
    <button class="btn ghost sm lang-btn" data-action="lang" type="button"></button>
  </div>
  <div class="home">
    <div class="game-logo" id="game-logo"></div>
    <p class="tagline" data-i18n="home.tagline"></p>

    <div class="panel">
      <label class="field"><span data-i18n="home.name"></span><input id="name-input" maxlength="16" autocomplete="nickname" spellcheck="false" data-i18n-placeholder="home.namePh"></label>
      <div class="field" role="group" aria-labelledby="pick-label">
        <span id="pick-label" data-i18n="privacy.label"></span>
        <div class="seg seg-privacy">${segOptions('pick')}</div>
        <p class="privacy-hint" id="pick-hint"></p>
        <input class="hidden" id="pick-pin" inputmode="numeric" maxlength="4" autocomplete="off" spellcheck="false" data-i18n-placeholder="privacy.pinPh" data-i18n-aria="privacy.pin">
      </div>
      <button id="btn-create" class="btn primary big" data-i18n="home.create" type="button"></button>
      <div class="divider"><span data-i18n="home.or"></span></div>
      <form id="join-form" class="join-row" novalidate>
        <input id="code-input" maxlength="4" placeholder="CODE" autocomplete="off" spellcheck="false" data-i18n-aria="home.code">
        <button class="btn" type="submit" data-i18n="home.join"></button>
      </form>
      <div id="room-list" class="room-list"></div>
    </div>

    <div class="panel">
      <h3 class="panel-title" data-i18n="home.friendsFrom"></h3>
      <div id="home-addresses" class="addresses"><span class="muted small" data-i18n="home.lookingUp"></span></div>
      <button class="btn sm" data-action="rules" type="button">${icon('book')}<span data-i18n="home.howTo"></span></button>
    </div>
  </div>
</section>

<section id="screen-lobby" class="screen hidden">
  <header class="topbar">
    <button class="btn icon ghost" data-action="menu" type="button" data-i18n-title="top.menu">${icon('menu')}</button>
    <button class="room-code" id="lobby-code" data-action="copy-invite" type="button" data-i18n-title="invite.copy"><small data-i18n="top.room"></small><strong>----</strong></button>
    ${barRight()}
  </header>
  <div class="lobby">
    <section class="panel" id="panel-players">
      <h2 class="panel-title"><span><span data-i18n="lobby.players"></span> <span id="lobby-count" class="pill muted"></span></span><button id="btn-add-bot" class="btn sm" type="button">${icon('plus')}<span data-i18n="lobby.addBot"></span></button></h2>
      <div class="privacy" id="privacy">
        <span class="privacy-here" id="privacy-here"></span>
        <div class="field hidden" id="privacy-pick" role="group" aria-labelledby="privacy-label">
          <span id="privacy-label" data-i18n="privacy.label"></span>
          <div class="seg seg-privacy">${segOptions('room-privacy')}</div>
          <p class="privacy-hint" id="privacy-hint"></p>
        </div>
        <div class="privacy-code hidden" id="privacy-code"><b id="privacy-pin"></b><button class="btn sm" id="btn-new-pin" data-i18n="privacy.newCode" type="button"></button></div>
        <form class="pin-edit hidden" id="pin-edit" novalidate>
          <input id="pin-edit-input" inputmode="numeric" maxlength="4" autocomplete="off" spellcheck="false" data-i18n-placeholder="privacy.pinPh" data-i18n-aria="privacy.pin">
          <button class="btn primary" type="submit" data-i18n="privacy.save"></button>
          <button class="btn ghost" type="button" data-i18n="modal.cancel" id="pin-edit-cancel"></button>
        </form>
      </div>
      <div class="req-list" id="req-list"></div>
      <ul id="lobby-players" class="player-list"></ul>
      <p class="lobby-extra" id="lobby-extra"></p>
    </section>

    <section class="panel" id="panel-invite">
      <h2 class="panel-title" data-i18n="lobby.invite"></h2>
      <div id="lobby-qr" class="qr hidden"><div class="qr-img"></div><p class="caption" data-i18n="lobby.scan"></p></div>
      <p class="small muted invite-lead" data-i18n="lobby.inviteHint"></p>
      <div class="invite-link"><code id="invite-url"></code><button class="btn icon" data-action="copy-invite" data-i18n-title="invite.copy" type="button">${icon('copy')}</button><button class="btn icon" data-action="share" data-i18n-title="invite.share" type="button">${icon('share')}</button></div>
      <p class="invite-note" id="invite-note"></p>
      <p class="small muted" id="invite-orcode"></p>
      <details class="addresses-fold hidden" id="invite-others">
        <summary>${icon('chevron-right')}<span data-i18n="lobby.otherAddresses"></span></summary>
        <div class="addresses" id="lobby-addresses"></div>
      </details>
    </section>

    <section class="panel" id="panel-rules">
      <h2 class="panel-title"><span data-i18n="lobby.rules"></span><span id="rules-lock" class="pill muted"></span></h2>
      <form id="settings-form" class="settings" novalidate></form>
    </section>
  </div>
  <footer class="lobby-foot"><button id="btn-start" class="btn primary big" type="button"></button><p id="lobby-wait" class="muted"></p></footer>
</section>

<section id="screen-game" class="screen hidden">
  <header class="topbar">
    <button class="btn icon ghost" data-action="menu" type="button" data-i18n-title="top.menu">${icon('menu')}</button>
    <div class="tb-mid"><span class="tb-code"><span data-i18n="top.room"></span> <b id="g-code"></b></span><span id="g-round" class="tb-round"></span></div>
    ${barRight()}
  </header>
  <div id="request-bar" class="request-bar hidden" role="status"><span class="pname"></span><button class="btn sm primary" data-req-accept type="button"></button><button class="btn sm" data-req-no type="button"></button></div>
  <div id="game-body" class="game-body"></div>
</section>`;

const OVERLAYS = `
<aside id="drawer" class="drawer" data-i18n-aria="title.chat" aria-hidden="true">
  <div class="drawer-tabs">
    <div class="tabs"><button class="tab active" type="button" data-tab="chat" data-i18n="drawer.chat"></button><button class="tab" type="button" data-tab="log" data-i18n="drawer.log"></button></div>
    <button class="btn icon ghost" data-action="chat" data-i18n-title="drawer.close" type="button">${icon('close')}</button>
  </div>
  <div id="chat-list" class="feed empty" data-i18n-data-empty="chat.empty"></div>
  <div id="log-list" class="feed empty hidden" data-i18n-data-empty="log.empty"></div>
  <div id="reactions" class="reactions">${REACTIONS.map(e => `<button type="button" data-react="${e}" aria-label="${e}">${e}</button>`).join('')}</div>
  <form id="chat-form" class="chat-form" novalidate><input id="chat-input" maxlength="240" autocomplete="off" data-i18n-placeholder="chat.placeholder"><button class="btn" type="submit" data-i18n="chat.send"></button></form>
</aside>

<div id="modal-menu" class="modal hidden" role="dialog" aria-modal="true" aria-labelledby="menu-title">
  <div class="modal-box small" tabindex="-1">
    <div class="sheet-head"><h2 id="menu-title" data-i18n="menu.title"></h2><button class="btn icon ghost" data-close data-i18n-title="modal.close" type="button">${icon('close')}</button></div>
    <div class="menu-room hidden" id="menu-room"><div><small data-i18n="top.room"></small><b id="menu-code"></b></div><button class="btn sm" data-action="copy-invite" type="button">${icon('copy')}<span data-i18n="menu.copyLink"></span></button></div>
    <div class="menu-list" id="menu-list"></div>
    <button class="btn danger ghost menu-leave hidden" data-action="leave" type="button">${icon('logout')}<span data-i18n="menu.leave"></span></button>
  </div>
</div>

<div id="modal-rules" class="modal hidden" role="dialog" aria-modal="true" aria-labelledby="rules-title">
  <div class="modal-box wide" tabindex="-1">
    <div class="sheet-head"><h2 id="rules-title" data-i18n="rules.title"></h2><button class="btn icon ghost" data-close data-i18n-title="modal.close" type="button">${icon('close')}</button></div>
    <div class="rules" data-i18n-html="rules.setup.html"></div>
    <div class="rules" data-i18n-html="rules.who.html"></div>
    <div id="game-rules" class="rules" data-i18n-html="rules.html"></div>
    <div class="rules" data-i18n-html="rules.voice.html"></div>
    <div class="modal-actions"><button class="btn primary" type="button" data-close data-i18n="rules.ok"></button></div>
  </div>
</div>

<div id="modal-pin" class="modal hidden" role="dialog" aria-modal="true" aria-labelledby="pin-title">
  <form class="modal-box small" id="pin-form" tabindex="-1" novalidate>
    <h2 id="pin-title">${icon('lock')}<span data-i18n="pin.title"></span></h2>
    <p class="muted" id="pin-text" data-i18n="pin.text"></p>
    <input id="pin-input" class="pin-input" inputmode="numeric" maxlength="4" autocomplete="off" data-i18n-aria="privacy.pin">
    <p class="form-error" id="pin-error" role="alert"></p>
    <div class="modal-actions"><button class="btn ghost" type="button" data-close data-i18n="modal.cancel"></button><button class="btn primary" type="submit" data-i18n="pin.go"></button></div>
  </form>
</div>

<div id="modal-waiting" class="modal hidden" data-locked role="dialog" aria-modal="true" aria-labelledby="waiting-title">
  <div class="modal-box small waiting-box" tabindex="-1">
    <span class="spinner" aria-hidden="true"></span>
    <h2 id="waiting-title"></h2>
    <p class="muted" data-i18n="req.mayTake"></p>
    <button class="btn" data-action="cancel-join" data-i18n="req.cancel" type="button"></button>
  </div>
</div>

<div id="conn-banner" class="conn-banner hidden" role="status">${icon('signal-off')}<span data-i18n="conn.reconnecting"></span></div>
<div id="toasts" class="toasts" aria-live="polite"></div>`;

export function createShell(cfg) {
  // ---------- state ----------
  const app = {
    session: null,      // { code, game, id, token }
    state: null,        // the room, as the server last described it
    info: null,         // /api/info: addresses, the online link
    rooms: null,        // open rooms on the home screen (null: the server wasn't reached)
    booting: true,      // the first state after (re)connecting plays no sounds or animations
    skew: 0,
    es: null,
    pollGen: 0,
    usePolling: false,
    drawerOpen: false,
    drawerTab: 'chat',
    unread: 0,
    chatMsgs: [],
    inviteKey: '',      // from an invite link: gets past the room's code
    joinAbort: null,    // stops a join attempt when the player gives up
    joinCode: '',       // the room being asked for
    joinRequest: null,  // the token of a join request the host hasn't answered yet
    pinResolve: null,
    playersSig: '',
    recheckTimer: 0,
  };

  // ---------- what the game page looks like ----------
  document.body.insertAdjacentHTML('afterbegin', PAGE);
  document.body.insertAdjacentHTML('beforeend', OVERLAYS);
  const template = document.getElementById('game-screen');
  for (const node of [...template.content.children]) {
    if (node.classList.contains('modal')) document.body.appendChild(node);         // the game's own dialogs
    else if (node.dataset.slot === 'home') $('#game-logo').append(node);            // its logo on the home screen
    else $('#game-body').appendChild(node);                                         // its board
  }
  template.remove();
  // the host's pause: over the board, under the top bar (chat and menu stay at hand)
  $('#game-body').insertAdjacentHTML('beforeend', `<div id="pause-veil" class="pause-veil hidden" role="status">
    <div class="pause-box">${icon('pause')}<h2 data-i18n="pause.title"></h2><p id="pause-by" class="muted"></p>
    <button id="btn-resume" class="btn primary big" type="button">${icon('play')}<span data-i18n="pause.resume"></span></button></div></div>`);

  // ---------- helpers ----------
  const me = () => app.state?.me;
  const member = id => app.state?.members.find(m => m.id === id);
  const isHost = () => Boolean(app.state && app.state.hostId === app.state.me);
  const game = () => app.state?.game;
  const colorOf = id => safeColor(member(id)?.color);
  const nameOf = (id, you = true) => (id === me() && you ? t('you') : member(id)?.name ?? t('someone'));
  const hostName = () => member(app.state?.hostId)?.name || t('theHost');
  const inRoom = () => Boolean(app.state);

  // Server errors arrive as { error, code, params }; prefer our own words.
  function errorMessage(err) {
    if (err.network) return t('err.connection');
    if (err.code && has(`err.${err.code}`)) return t(`err.${err.code}`, cfg.errorParams ? cfg.errorParams(err.params || {}) : err.params || {});
    return err.message;
  }

  async function api(path, body, { signal } = {}) {
    let res;
    try {
      res = await fetch(`/api/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}), signal });
    } catch (err) {
      if (err.name === 'AbortError') throw err;
      const e = new Error(t('err.connection'));
      e.network = true;
      throw e;
    }
    let data = {};
    try { data = await res.json(); } catch { /* empty */ }
    if (!res.ok) {
      const err = new Error(data.error || t('err.requestFailed', { status: res.status }));
      err.status = res.status;
      err.code = data.code;
      err.params = data.params;
      throw err;
    }
    return data;
  }

  // Send something to the room. Resolves true, or false after telling the player why not.
  // quiet(err) returns true to handle that error yourself (act then resolves the error).
  async function act(action, extra = {}, { quiet } = {}) {
    if (!app.session) return false;
    try {
      await api('action', { code: app.session.code, token: app.session.token, action, ...extra });
      return true;
    } catch (err) {
      if (quiet?.(err)) return err;
      sfx.error();
      toast(errorMessage(err), 'error');
      if (err.status === 404) recheck();
      return false;
    }
  }

  // ---------- voice chat ----------
  const voice = createVoice({
    send: (action, extra) => {
      if (!app.session) return Promise.resolve(false);
      if (action === 'voice') return act('voice', extra);
      return api('action', { code: app.session.code, token: app.session.token, action, ...extra }).catch(() => {});
    },
    onChange: renderVoice,
    onSpeaking: (id, on) => { for (const el of speakerEls(id)) el.toggleAttribute('data-speaking', on); },
    notify: key => toast(t(key), 'info', 4500),
  });

  function speakerEls(id) {
    const own = cfg.anchorFor ? [cfg.anchorFor(id)] : [];
    return [$(`#lobby-players li[data-id="${id}"] .avatar`), ...own]
      .filter(Boolean)
      .map(el => (el.classList.contains('avatar') ? el : el.querySelector('.avatar')))
      .filter(Boolean);
  }
  const anchorFor = id => (document.body.dataset.screen === 'lobby' ? $(`#lobby-players li[data-id="${id}"] .avatar`) : cfg.anchorFor?.(id));
  const voiceTag = m => (m?.voice
    ? `<span class="tag voice" role="img" title="${esc(t(m.voiceMuted ? 'voice.mutedTag' : 'voice.onTag'))}">${icon(m.voiceMuted ? 'mic-off' : 'mic')}</span>`
    : '');

  // One button: join the voice chat, then mute or unmute.
  function renderVoice() {
    for (const b of $$('.voice-btn')) {
      b.classList.toggle('hidden', !voice.supported);
      b.classList.toggle('on', voice.on);
      b.classList.toggle('muted', voice.on && voice.muted);
      b.innerHTML = icon(voice.on ? (voice.muted ? 'mic-off' : 'mic') : 'headset');
      const label = t(!voice.on ? 'voice.join' : voice.muted ? 'voice.unmute' : 'voice.mute');
      b.title = label;
      b.setAttribute('aria-label', label);
    }
    if (isOpen('menu')) renderMenu();
  }

  // ---------- the seat, and how to reach the server ----------
  function saveSession(s) {
    app.session = s;
    sessionStore.set(KEY, s);
    app.inviteKey = '';
    // the room is offered back on the home screen after a reload
    store.set(LAST, { code: s.code, game: cfg.game, id: s.id, token: s.token, name: $('#name-input').value.trim() });
  }
  const lastSession = () => { const l = store.get(LAST, null); return l && l.game === cfg.game ? l : null; };
  function clearSession() {
    app.session = null;
    sessionStore.remove(KEY);
    store.set(LAST, null);
  }

  function enterRoom(session) {
    saveSession(session);
    app.booting = true;
    history.replaceState(null, '', `?room=${session.code}`);
    connect();
  }

  function disconnect() {
    clearTimeout(app.watchdog);
    app.pollGen++;
    if (app.es) { app.es.onerror = null; app.es.close(); app.es = null; }
  }

  // Live updates come over an event stream. It opens with a one-use ticket, never with the
  // session token: URLs end up in proxy logs, and a spent ticket is worth nothing.
  let reconnectTimer = 0;
  async function connect() {
    // a connection opened now is the one that was waiting to be
    clearTimeout(reconnectTimer);
    disconnect();
    const gen = app.pollGen;
    const session = app.session;
    let ticket;
    try {
      ({ ticket } = await api('ticket', session));
    } catch (err) {
      if (app.pollGen !== gen) return;
      if (err.status === 404) return recheck();
      return later(gen, 1500);
    }
    if (app.pollGen !== gen || app.session !== session) return;
    if (app.usePolling) return pollLoop(gen, ticket);
    const es = new EventSource(`/api/stream?ticket=${encodeURIComponent(ticket)}`);
    app.es = es;
    let heard = false;
    app.watchdog = setTimeout(() => {
      if (heard || app.es !== es) return;
      // some proxies (the online link's tunnel among them) hold a stream back until it
      // closes: switch for good to long polling, which they pass through
      app.usePolling = true;
      connect();
    }, STREAM_WATCHDOG_MS);
    es.onopen = () => setConn(true);
    es.onmessage = ev => {
      heard = true;
      let msg;
      try { msg = JSON.parse(ev.data); } catch { return; }
      onMessage(msg);
    };
    es.onerror = () => {
      if (app.es !== es) return;
      // the ticket is spent: a new connection needs a new one
      es.close();
      app.es = null;
      setConn(false);
      recheck();
    };
  }

  // Each poll is held open until there is something to say, so updates arrive right away.
  // Sent as POST JSON so neither the one-use ticket nor the session's cid appears in proxy URL logs.
  async function pollLoop(gen, ticket) {
    let cid = '';
    let misses = 0;
    while (app.pollGen === gen && app.session) {
      try {
        const res = await fetch('/api/poll', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(cid ? { cid } : { ticket }),
          cache: 'no-store',
        });
        if (app.pollGen !== gen) return;
        if (res.status === 404) { recheck(); return; }
        if (!res.ok) throw new Error(res.status);
        const data = await res.json();
        cid = data.cid;
        misses = 0;
        setConn(true);
        for (const msg of data.messages) {
          if (app.pollGen !== gen) return;
          onMessage(msg);
        }
      } catch {
        if (app.pollGen !== gen) return;
        setConn(false);
        await sleep(Math.min(8000, 1500 * 2 ** misses++));
      }
    }
  }

  function later(gen, ms) {
    clearTimeout(reconnectTimer);
    reconnectTimer = setTimeout(() => { if (app.pollGen === gen && app.session) connect(); }, ms);
  }

  let misses = 0;   // connections in a row that didn't last: each waits a little longer
  async function recheck() {
    clearTimeout(app.recheckTimer);
    if (!app.session) return;
    try {
      await api('check', app.session);
    } catch (err) {
      if (err.status === 404) return leaveToHome(t('toast.roomGone'));
      app.recheckTimer = setTimeout(recheck, 2500);
      return;
    }
    later(app.pollGen, Math.min(4000, 600 * ++misses));
  }

  function setConn(ok) {
    clearTimeout(app.connTimer);
    if (ok) misses = 0;   // heard from the server: the next hiccup can be retried at once
    if (ok) { $('#conn-banner').classList.add('hidden'); return; }
    app.connTimer = setTimeout(() => { if (app.session) $('#conn-banner').classList.remove('hidden'); }, 1500);
  }

  function onMessage(msg) {
    switch (msg.type) {
      case 'state': {
        const prev = app.state;
        app.state = msg.state;
        app.skew = msg.state.serverTime - Date.now();
        render(prev);
        app.booting = false;
        break;
      }
      case 'chat': addChat(msg.msg, true); break;
      case 'chatHistory':
        app.chatMsgs = [];
        $('#chat-list').innerHTML = '';
        for (const m of msg.messages) addChat(m, false);
        break;
      case 'react': bubble(anchorFor(msg.from), msg.emoji, 'emoji'); break;
      case 'signal': voice.onSignal(msg.from, msg.data); break;
      case 'kicked':
        disconnect();
        // leaving of one's own accord is said once: by this line, or by the answer to the leave
        if (msg.reason === 'left' && !app.session) break;
        leaveToHome(has(`kick.${msg.reason}`) ? t(`kick.${msg.reason}`) : msg.reason);
        break;
      default: break;
    }
  }

  function render(prev) {
    const s = app.state;
    if (!s) return;
    voice.sync(s.members, s.me);
    renderVoice();
    if (s.game) {
      showScreen('game');
      $('#g-code').textContent = s.code;
      renderPause(s);
    } else {
      showScreen('lobby');
      renderLobby(s);
    }
    renderRequests();
    if (isOpen('menu')) renderMenu();
    cfg.onState(s, prev);
  }

  function renderPause(s) {
    const p = s.paused;
    $('#pause-veil').classList.toggle('hidden', !p);
    document.body.classList.toggle('is-paused', Boolean(p));
    if (!p) return;
    const by = p.by === app.state.me ? t('pause.byMe') : t('pause.by', { name: nameOf(p.by) });
    $('#pause-by').textContent = isHost() ? by : `${by} · ${t('pause.wait')}`;
    $('#btn-resume').classList.toggle('hidden', !isHost());
  }

  // ---------- screens ----------
  let wakeLock = null;
  // Phones dim and lock mid-game otherwise, which drops the connection. (Browsers only offer
  // this on https or localhost, e.g. the online link.)
  function keepAwake(on) {
    if (!on || document.hidden) { wakeLock?.then(l => l?.release()); wakeLock = null; return; }
    if (!wakeLock && navigator.wakeLock) wakeLock = navigator.wakeLock.request('screen').catch(() => null);
  }

  function showScreen(name) {
    const changed = document.body.dataset.screen !== name;
    for (const s of ['home', 'lobby', 'game']) $(`#screen-${s}`).classList.toggle('hidden', s !== name);
    document.body.dataset.screen = name;
    keepAwake(name === 'game');
    if (name === 'home') startRoomPolling(); else stopRoomPolling();
    if (changed) cfg.onScreen?.(name);
  }

  function leaveToHome(message) {
    voice.leave(true);
    clearTimeout(app.recheckTimer);
    disconnect();
    clearSession();
    app.state = null;
    app.chatMsgs = [];
    app.joinRequest = null;
    $('#chat-list').innerHTML = '';
    setFeedState('chat');
    clearLog();
    app.unread = 0;
    updateBadge();
    toggleDrawer(false);
    closeAllModals();
    setConn(true);
    history.replaceState(null, '', location.pathname);
    showScreen('home');
    if (message) toast(message, 'info', 3500);
  }

  async function leaveRoom() {
    // the room also says "you're out" on its own line, which may arrive first and have said so
    if (await act('leave') && app.session) leaveToHome(t('toast.left'));
  }

  // ---------- home ----------
  const myName = () => {
    const input = $('#name-input');
    const name = input.value.trim();
    if (!name) {
      toast(t('toast.enterName'), 'error');
      input.focus();
      return null;
    }
    store.set(NAME, name);
    return name;
  };
  const pickedPrivacy = () => document.querySelector('#screen-home input[name="pick"]:checked')?.value || 'open';

  function renderPrivacyPick() {
    const mode = pickedPrivacy();
    $('#pick-hint').textContent = t(`privacy.${mode}.hint`);
    $('#pick-pin').classList.toggle('hidden', mode !== 'locked');
  }

  function setBusy(on) {
    for (const b of [$('#btn-create'), $('#join-form .btn')]) b.disabled = on;
  }

  async function createRoom() {
    const name = myName();
    if (!name) return;
    const privacy = pickedPrivacy();
    const pin = $('#pick-pin').value.trim();
    if (privacy === 'locked' && !PIN_RE.test(pin)) {
      toast(t('privacy.badPin'), 'error');
      $('#pick-pin').focus();
      return;
    }
    setBusy(true);
    try {
      enterRoom(await api('create', { name, game: cfg.game, privacy, pin: privacy === 'locked' ? pin : undefined, device: deviceId() }));
    } catch (err) {
      toast(errorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  // Asks for the room's code until it's right, or the player gives up. Resolves to a session or null.
  async function joinWithCode(body) {
    let error = '';
    for (;;) {
      const pin = await askPin(error);
      if (pin == null) return null;
      try {
        return await api('join', { ...body, pin });
      } catch (err) {
        if (err.code === 'badPin') error = t('err.badPin');
        else if (err.code === 'pinLocked') error = t('err.pinLocked', err.params || {});
        else throw err;
      }
    }
  }

  // One go at getting into a room. Resolves to a session, or null (the player gave up).
  async function joinAttempt(body) {
    app.joinAbort = new AbortController();
    const { signal } = app.joinAbort;
    app.joinCode = body.code;
    // a room where the host lets people in takes a moment: say so rather than look frozen
    const slow = setTimeout(() => openWaiting(body.code), 700);
    let data;
    try {
      data = await api('join', body, { signal });
    } catch (err) {
      clearTimeout(slow);
      if (err.code === 'needPin') return joinWithCode(body);
      throw err;   // (a wrong code is dealt with inside joinWithCode)
    }
    clearTimeout(slow);
    for (let round = 0; data.pending; round++) {
      // still waiting for the host: the same request is held open again
      app.joinRequest = data.request;
      if (round >= ASK_ROUNDS) { toast(t('req.noAnswer'), 'info', 3500); return null; }
      data = await api('join', { code: body.code, request: data.request }, { signal });
    }
    app.joinRequest = null;
    if (data.cancelled) return null;
    if (data.declined) {
      toast(t(data.reason === 'privacy' ? 'req.closed' : 'req.declined'), 'info', 3500);
      return null;
    }
    return data;
  }

  async function joinRoom(raw) {
    const name = myName();
    if (!name) return;
    const code = String(raw || '').trim().toUpperCase();
    if (code.length !== 4) {
      toast(t('toast.codeLength'), 'error');
      $('#code-input').focus();
      return;
    }
    const last = lastSession();
    const body = {
      code, name, game: cfg.game, device: deviceId(),
      token: last?.code === code ? last.token : undefined,   // coming back to the seat you left
      key: app.inviteKey || undefined,
    };
    setBusy(true);
    try {
      const session = await joinAttempt(body);
      if (session) enterRoom(session);
    } catch (err) {
      if (err.name === 'AbortError') return;
      // that code belongs to another game of the hub: go there
      if (err.code === 'wrongGame' && /^[a-z]+$/.test(err.params?.game || '')) {
        location.href = `/${err.params.game}/?room=${code}`;
        return;
      }
      toast(errorMessage(err), 'error');
    } finally {
      app.joinAbort = null;
      setBusy(false);
      closeModal('pin');
      closeModal('waiting');
    }
  }

  function giveUpAsking() {
    // take the request back, so it stops waiting on the host's screen. Until the first
    // request has been held a while there is no token for it: this browser's id will do.
    const mine = app.joinRequest ? { request: app.joinRequest } : { device: deviceId() };
    app.joinAbort?.abort();
    if (app.joinCode) api('join', { code: app.joinCode, ...mine, cancel: true }).catch(() => {});
  }

  async function askPin(error = '') {
    const input = $('#pin-input');
    const first = !isOpen('pin');
    if (first) openModal('pin');
    $('#pin-error').textContent = error;
    if (error) {
      input.classList.remove('bad');
      void input.offsetWidth;
      input.classList.add('bad');
    }
    input.value = '';
    setTimeout(() => input.select(), first ? 250 : 0);
    return new Promise(resolve => { app.pinResolve = resolve; });
  }

  async function openWaiting(code) {
    $('#waiting-title').textContent = t('req.waiting', { host: t('theHost') });
    openModal('waiting');
    // who is being waited for (only the hub's room list knows)
    try {
      const room = await (await fetch(`/api/room?code=${encodeURIComponent(code)}`)).json();
      if (room.host && isOpen('waiting')) $('#waiting-title').textContent = t('req.waiting', { host: room.host });
    } catch { /* the generic line stays */ }
  }

  function startRoomPolling() {
    stopRoomPolling();
    const poll = async () => {
      try {
        const res = await fetch(`/api/rooms?game=${cfg.game}`);
        if (!res.ok) throw new Error(res.status);
        app.rooms = (await res.json()).rooms;
      } catch { app.rooms = null; }
      renderRoomList();
    };
    poll();
    app.roomTimer = setInterval(poll, 3000);
  }
  const stopRoomPolling = () => clearInterval(app.roomTimer);

  function renderRoomList() {
    const last = lastSession();
    const rooms = app.rooms || [];
    const items = [];
    if (last && rooms.some(r => r.code === last.code)) {
      items.push(`<button class="room-item" data-rejoin="1" type="button">
        <span><b>${esc(last.code)}</b><small>${esc(t('rooms.rejoin', { name: last.name || '?' }))}</small></span>
        <span></span><span class="status">${esc(t('rooms.rejoinTag'))}</span></button>`);
    }
    for (const r of rooms) {
      if (last && r.code === last.code) continue;
      const private_ = r.privacy === 'locked' ? 'locked' : r.privacy === 'approval' ? 'approval' : '';
      items.push(`<button class="room-item" data-join="${esc(r.code)}" type="button">
        <span><b>${esc(r.code)}</b><small>${esc(t('rooms.desc', { host: r.host, n: r.players }))}</small></span>
        <span>${private_ ? `<span class="room-privacy">${icon(PRIVACY_ICON[private_])}${esc(t(`rooms.privacy.${private_}`))}</span>` : ''}</span>
        <span class="status ${r.status}">${esc(t(`rooms.status.${r.status}`))}</span></button>`);
    }
    if (!items.length) {
      const text = app.rooms ? t('rooms.empty') : t('err.connection');
      items.push(`<div class="empty">${icon(app.rooms ? 'users' : 'signal-off')}<span>${esc(text)}</span></div>`);
    }
    $('#room-list').innerHTML = `<h3 class="caption" data-i18n="rooms.open"></h3>${items.join('')}`;
    applyStatic($('#room-list'));
  }

  // ---------- addresses ----------
  async function loadInfo() {
    try { app.info = await (await fetch('/api/info')).json(); } catch { app.info = null; }
    if (app.info?.iceServers) voice.setIceServers(app.info.iceServers);
    renderAddresses();
    renderInvite();
    // the online link takes a few seconds to open (and changes if it reconnects)
    if (app.info?.online) setTimeout(loadInfo, app.info.publicUrl ? 30000 : 3000);
  }

  // Every way into the site: the online link first, then this computer's own addresses.
  function addressList(code) {
    const suffix = code ? `/?room=${code}` : `/${cfg.game}/`;
    const port = app.info?.port || location.port || 80;
    const pub = app.info?.publicUrl;
    // someone who came in through the online link can't use the host's own addresses
    const viaPublic = pub && location.origin === new URL(pub).origin;
    const lan = viaPublic ? [] : (app.info?.addresses || []).map(a => ({ url: `http://${a.address}:${port}${suffix}`, iface: a.iface, weak: a.address.startsWith('169.254.') }));
    return {
      list: pub ? [{ url: pub + suffix, iface: t('addr.online'), online: true }, ...lan] : lan,
      pending: Boolean(app.info?.online && !pub),
      here: { url: `${location.origin}${suffix}`, iface: '' },
    };
  }

  const addressHtml = a => `
    <div class="addr${a.weak ? ' weak' : ''}${a.online ? ' online' : ''}">
      <div><a href="${esc(a.url)}" target="_blank" rel="noopener">${esc(a.url.replace(/^https?:\/\//, ''))}</a><small>${esc(a.iface)}${a.weak ? ` · ${esc(t('addr.weak'))}` : ''}</small></div>
      <button class="btn ghost sm" data-copy="${esc(a.url)}" type="button" data-i18n-title="btn.copy">${icon('copy')}</button>
    </div>`;

  function renderAddresses() {
    const box = $('#home-addresses');
    const { list, pending, here } = addressList('');
    let html = pending ? `<div class="addr pending"><small>${esc(t('addr.onlineWait'))}</small></div>` : '';
    if (!list.length) {
      html += addressHtml(here) + `<p class="muted small" style="margin:0">${esc(t('addr.none'))}</p>`;
    } else html += list.map(addressHtml).join('');
    box.innerHTML = html;
    applyStatic(box);
  }

  // ---------- lobby ----------
  function renderLobby(s) {
    $('#lobby-code strong').textContent = s.code;
    renderPrivacy(s);
    renderPlayers(s);
    fillSettings(s.settings, isHost());
    $('#rules-lock').textContent = isHost() ? t('lobby.youPick') : t('lobby.hostPicks');

    const start = $('#btn-start');
    const few = s.members.length < s.minPlayers;
    start.classList.toggle('hidden', !isHost());
    start.classList.toggle('primary', !few);
    start.disabled = few;
    start.textContent = few ? t('lobby.needPlayers', { n: s.minPlayers }) : t('lobby.start', { n: s.members.length });
    $('#lobby-wait').textContent = isHost() ? t('lobby.hint') : t('lobby.waiting', { name: hostName() });
    renderInvite();
  }

  // The line under the choices. A code that was tried too often is locked for good: that
  // is worth more than the usual sentence.
  const privacyHint = s => t(s?.pinDead && s.privacy === 'locked' ? 'privacy.pinDead' : `privacy.${s?.privacy || 'open'}.hint`);

  function renderPrivacy(s) {
    const host = isHost();
    const mode = s.privacy;
    $('#privacy-here').classList.toggle('hidden', host);
    $('#privacy-here').innerHTML = `${icon(PRIVACY_ICON[mode])}<span>${esc(t(`privacy.${mode}`))}</span>`;
    $('#privacy-pick').classList.toggle('hidden', !host);
    for (const input of $$('#privacy-pick input')) input.checked = input.value === mode;
    $('#privacy-hint').textContent = host ? privacyHint(s) : '';
    $('#privacy-code').classList.toggle('hidden', !host || mode !== 'locked');
    $('#privacy-pin').textContent = t('privacy.yourCode', { pin: s.pin || '' });
    $('#btn-new-pin').classList.toggle('hidden', !host);
    // the code is locked: changing it is the one thing to do, so that button asks for the tap
    $('#btn-new-pin').classList.toggle('beckon', Boolean(host && s.pinDead));
    if (!host) endPinEdit();
    renderInvite();
  }

  // The host picks who may get in. A locked room needs a code, and a room that wasn't locked
  // has none: the host types one first.
  async function setPrivacy(mode) {
    if (mode === 'locked') return startPinEdit();
    endPinEdit();
    await act('privacy', { privacy: mode });
  }

  // Asks for a new code. Saving it locks the room with that code (and changes it, if it was
  // locked already: the old invite link stops working).
  function startPinEdit() {
    $('#pin-edit').classList.remove('hidden');
    $('#pin-edit-input').value = '';
    $('#privacy-hint').textContent = t('privacy.newCodeNote');
    $('#pin-edit-input').focus();
  }

  function endPinEdit() {
    $('#pin-edit').classList.add('hidden');
    if (!app.state) return;
    // the choice that wasn't finished goes back to the room's real one
    for (const input of $$('#privacy-pick input')) input.checked = input.value === app.state.privacy;
    $('#privacy-hint').textContent = isHost() ? privacyHint(app.state) : '';
  }

  async function savePin() {
    const pin = $('#pin-edit-input').value.trim();
    if (!PIN_RE.test(pin)) {
      toast(t('privacy.badPin'), 'error');
      $('#pin-edit-input').focus();
      return;
    }
    // the switch only moves once the server agrees
    if (await act('privacy', { privacy: 'locked', pin })) endPinEdit();
  }

  function renderPlayers(s) {
    const host = isHost();
    const sig = JSON.stringify([s.members, s.hostId, host, getLang(), s.maxPlayers]);
    if (sig !== app.playersSig) {
      app.playersSig = sig;
      $('#lobby-count').textContent = t('lobby.count', { n: s.members.length, max: s.maxPlayers });
      $('#lobby-players').innerHTML = s.members.map(m => `
        <li data-id="${m.id}">
          ${avatarHtml(m)}
          <span class="pmain"><span class="pname">${esc(m.name)}</span>
            <span class="ptags">
              ${m.id === s.hostId ? `<span class="tag host">${icon('crown')}${esc(t('tag.host'))}</span>` : ''}
              ${m.id === s.me ? `<span class="tag you">${esc(t('tag.you'))}</span>` : ''}
              ${m.isBot ? `<span class="tag">${esc(t('tag.bot'))}</span>` : ''}
              ${!m.connected ? `<span class="tag off">${esc(t('tag.away'))}</span>` : ''}
              ${voiceTag(m)}
            </span></span>
          ${host && m.id !== s.me ? `<button class="btn icon ghost sm kick" data-kick="${m.id}" type="button" title="${esc(t('lobby.remove', { name: m.name }))}" aria-label="${esc(t('lobby.remove', { name: m.name }))}">${icon('close')}</button>` : ''}
        </li>`).join('');
      for (const m of s.members) if (voice.isSpeaking(m.id)) speakerEls(m.id).forEach(el => el.setAttribute('data-speaking', ''));
    }
    $('#btn-add-bot').classList.toggle('hidden', !host || s.members.length >= s.maxPlayers);
    $('#lobby-extra').innerHTML = cfg.lobbyExtra ? cfg.lobbyExtra(s) || '' : '';
  }

  // The link that gets friends into this room. The host's carries the key of a locked room,
  // so a friend with the link needs no code.
  function inviteUrl() {
    if (!app.state) return null;
    const { list, here } = addressList(app.state.code);
    const base = (list.find(a => !a.weak) || here).url;
    return app.state.inviteKey ? `${base}&k=${app.state.inviteKey}` : base;
  }

  function renderInvite() {
    const box = $('#invite-url');
    if (!app.state || !box) return;
    const s = app.state;
    const url = inviteUrl();
    // the link itself only changes with the room or the addresses: don't re-select it under a finger
    if (box.dataset.url !== url) {
      box.dataset.url = url;
      box.textContent = url;
    }
    $('#invite-orcode').textContent = t('lobby.orCode', { code: s.code });
    if (s.privacy === 'locked') $('#invite-note').innerHTML = `${icon('lock')}<span>${esc(t(s.inviteKey ? 'lobby.linkNote' : 'privacy.askHost'))}</span>`;
    $('#invite-note').classList.toggle('hidden', s.privacy !== 'locked');
    const qr = $('#lobby-qr');
    qr.classList.toggle('hidden', !url);
    if (url && qr.dataset.url !== url) {
      qr.dataset.url = url;
      qr.querySelector('.qr-img').innerHTML = qrSvg(url);
    }
    // the other ways in (LAN addresses when there is an online link, and so on)
    const { list } = addressList(s.code);
    const main = list.find(a => !a.weak) || list[0];
    const others = list.filter(a => a !== main);
    const fold = $('#invite-others');
    fold.classList.toggle('hidden', !others.length);
    $('#lobby-addresses').innerHTML = others.map(addressHtml).join('');
    applyStatic($('#lobby-addresses'));
    $('[data-action="share"]')?.classList.toggle('hidden', !navigator.share);
  }

  // ---------- people asking to join ----------
  const reqRow = r => `
    <div class="req-row">
      <span class="avatar">${esc([...r.name][0] || '?')}</span>
      <span class="pname">${esc(r.name)}</span>
      <button class="btn sm primary" data-req-accept="${esc(r.id)}" type="button">${esc(t('req.letIn'))}</button>
      <button class="btn sm ghost" data-req-no="${esc(r.id)}" type="button" aria-label="${esc(t('req.wants', { name: r.name }))}: ${esc(t('req.no'))}">${esc(t('req.no'))}</button>
    </div>`;

  // Only the host sees these. In the lobby they head the list of players; during a game
  // they drop in under the top bar, out of the way of the table.
  function renderRequests() {
    const list = app.state?.requests || [];
    const lobby = document.body.dataset.screen === 'lobby';
    $('#req-list').innerHTML = lobby ? list.map(reqRow).join('') : '';
    $('#req-list').classList.toggle('hidden', !lobby || !list.length);
    const bar = $('#request-bar');
    const show = !lobby && list.length > 0;
    bar.classList.toggle('hidden', !show);
    if (!show) return;
    const first = list[0];
    bar.querySelector('.pname').textContent = t('req.wants', { name: first.name }) + (list.length > 1 ? ` ${t('req.more', { n: list.length - 1 })}` : '');
    const yes = $('[data-req-accept]', bar);
    const no = $('[data-req-no]', bar);
    yes.dataset.reqAccept = first.id;
    no.dataset.reqNo = first.id;
    yes.textContent = t('req.letIn');
    no.textContent = t('req.no');
  }

  // ---------- rules form ----------
  function buildSettings() {
    const form = $('#settings-form');
    form.innerHTML = (cfg.settings || []).map(s => {
      const hint = s.hint ? `<small data-i18n="set.${s.key}.hint"></small>` : '';
      const label = `<span class="lbl"><b data-i18n="set.${s.key}"></b>${hint}</span>`;
      if (s.type === 'bool') return `<label class="setting">${label}<span class="switch"><input type="checkbox" role="switch" name="${s.key}"><i></i></span></label>`;
      return `<label class="setting">${label}<select name="${s.key}">${s.options.map(([v]) => `<option value="${v}"></option>`).join('')}</select></label>`;
    }).join('');
    applyStatic(form);   // the page was translated before these rows existed
    labelSettings();
    form.addEventListener('change', () => {
      const settings = {};
      for (const s of cfg.settings) {
        const el = form.elements[s.key];
        settings[s.key] = s.type === 'bool' ? el.checked : Number(el.value);
      }
      act('settings', { settings });
    });
  }

  function labelSettings() {
    const form = $('#settings-form');
    for (const s of cfg.settings || []) {
      if (s.type !== 'select') continue;
      for (const [v, label] of s.options) {
        const opt = [...form.elements[s.key].options].find(o => o.value === String(v));
        if (opt) opt.textContent = label();
      }
    }
  }

  function fillSettings(settings, editable) {
    const form = $('#settings-form');
    for (const s of cfg.settings || []) {
      const el = form.elements[s.key];
      if (s.type === 'bool') el.checked = Boolean(settings[s.key]);
      else {
        const v = String(settings[s.key]);
        // a value this page doesn't offer (a newer server): shown rather than dropped
        if (![...el.options].some(o => o.value === v)) el.add(new Option(v, v));
        el.value = v;
      }
      el.disabled = !editable;
    }
    cfg.onSettingsFilled?.(settings, editable);
  }

  // ---------- chat & log ----------
  function chatEl(m) {
    const div = document.createElement('div');
    const mine = m.from && m.from === app.session?.id;
    if (m.system) {
      div.className = 'msg system';
      div.textContent = m.code ? t(`sys.${m.code}`, m.params || {}) : m.text;
    } else {
      div.className = `msg${mine ? ' me' : ''}`;
      div.innerHTML = `<b style="--av:${safeColor(m.color)}"><i></i>${esc(m.name)}</b>${esc(m.text)}`;
    }
    return div;
  }

  function addChat(m, live) {
    app.chatMsgs.push(m);
    if (app.chatMsgs.length > 150) app.chatMsgs.shift();
    const list = $('#chat-list');
    list.appendChild(chatEl(m));
    while (list.children.length > 150) list.firstChild.remove();
    list.scrollTop = list.scrollHeight;
    setFeedState('chat');
    if (!live || m.system) return;
    if (!(app.drawerOpen && app.drawerTab === 'chat')) {
      app.unread++;
      updateBadge();
    }
    if (m.from !== app.session?.id) {
      sfx.chat();
      bubble(anchorFor(m.from), m.text.length > 28 ? `${m.text.slice(0, 27)}…` : m.text);
    }
  }

  // An empty chat or log says so instead of showing a blank panel.
  function setFeedState(which) {
    for (const id of ['chat-list', 'log-list']) {
      const list = document.getElementById(id);
      list.classList.toggle('empty', !list.children.length);
      if (id === `${which}-list`) list.scrollTop = list.scrollHeight;
    }
  }
  const setFeedText = () => {
    $('#chat-list').dataset.empty = t('chat.empty');
    $('#log-list').dataset.empty = t('log.empty');
  };

  // One line in the game log. `html` is the game's own (names already escaped); `dot` is an
  // optional colour, `mark` an optional icon.
  function logLine(html, { dot = '', mark = '' } = {}) {
    const list = $('#log-list');
    const line = document.createElement('div');
    line.className = 'log-line';
    line.innerHTML = `${dot ? `<span class="dot" style="background:${safeColor(dot)}"></span>` : mark ? `<span class="li">${mark}</span>` : ''}${html}`;
    list.appendChild(line);
    while (list.children.length > 300) list.firstChild.remove();
    list.scrollTop = list.scrollHeight;
    setFeedState('log');
  }
  function clearLog() {
    $('#log-list').innerHTML = '';
    setFeedState('log');
  }

  function updateBadge() {
    for (const b of $$('.chat-btn .badge')) {
      b.textContent = app.unread > 9 ? '9+' : String(app.unread);
      b.classList.toggle('hidden', app.unread === 0);
    }
  }

  function toggleDrawer(open = !app.drawerOpen) {
    app.drawerOpen = open;
    const drawer = $('#drawer');
    drawer.classList.toggle('open', open);
    drawer.setAttribute('aria-hidden', String(!open));
    if (open) {
      setDrawerTab(app.drawerTab);
      if (matchMedia('(pointer: fine)').matches) setTimeout(() => $('#chat-input').focus(), 250);
    }
  }

  function setDrawerTab(tab) {
    app.drawerTab = tab;
    for (const el of $$('.drawer .tab')) {
      el.classList.toggle('active', el.dataset.tab === tab);
      el.setAttribute('aria-selected', String(el.dataset.tab === tab));
    }
    const chat = tab === 'chat';
    $('#chat-list').classList.toggle('hidden', !chat);
    $('#log-list').classList.toggle('hidden', chat);
    $('#chat-form').classList.toggle('hidden', !chat);
    $('#reactions').classList.toggle('hidden', !chat);
    if (chat) { app.unread = 0; updateBadge(); }
    const list = $(chat ? '#chat-list' : '#log-list');
    list.scrollTop = list.scrollHeight;
  }

  // ---------- dialogs ----------
  // Any element #modal-<name>: the shell's (menu, the room's code, waiting) and the game's.
  const modalEl = name => document.getElementById(`modal-${name}`);
  const isOpen = name => { const el = modalEl(name); return Boolean(el) && !el.classList.contains('hidden'); };
  const modalOpen = () => $$('.modal').some(m => !m.classList.contains('hidden'));
  const topModal = () => $$('.modal').filter(m => !m.classList.contains('hidden')).pop();

  function openModal(name) {
    const el = modalEl(name);
    if (!el || !el.classList.contains('hidden')) return;
    el.classList.remove('hidden');
    // keyboard and screen-reader users land inside the dialog, not behind it
    const box = el.querySelector('.modal-box') || el;
    box.setAttribute('tabindex', '-1');
    setTimeout(() => box.focus({ preventScroll: true }), 50);
  }

  function closeModal(name) {
    const el = modalEl(name);
    if (!el || el.classList.contains('hidden')) return;
    el.classList.add('hidden');
    if (name === 'pin' && app.pinResolve) {
      app.pinResolve(null);
      app.pinResolve = null;
    }
    cfg.onModalClose?.(name);
  }

  function closeAllModals() {
    for (const m of $$('.modal')) closeModal(m.id.slice('modal-'.length));
  }

  // ---------- the menu ----------
  const row = (mark, label, attr, value = '') =>
    `<button class="menu-row" type="button" ${attr}>${icon(mark)}<span>${esc(label)}</span>${value ? `<span class="mr-val">${esc(value)}</span>` : ''}</button>`;
  const switchRow = (mark, label, key, on) =>
    `<label class="menu-row">${icon(mark)}<span>${esc(label)}</span><span class="switch"><input type="checkbox" role="switch" data-menu-switch="${key}"${on ? ' checked' : ''} aria-label="${esc(label)}"><i></i></span></label>`;

  function renderMenu() {
    const s = app.state;
    const playing = Boolean(s?.game && s.game.phase !== 'gameOver');
    const rows = [];
    if (s && voice.supported) {
      if (voice.on) {
        rows.push(switchRow('mic', t('menu.mic'), 'mute', !voice.muted));
        rows.push(row('headset', t('menu.voice.leave'), 'data-menu="voice-leave"'));
      } else rows.push(row('headset', t('menu.voice.join'), 'data-menu="voice-join"'));
    }
    rows.push(switchRow(isMuted() ? 'volume-off' : 'volume', t('menu.sound'), 'sound', !isMuted()));
    if (cfg.hasEffects) rows.push(switchRow('sparkles', t('menu.fx'), 'fx', !motion.reduced));
    rows.push(row('globe', t('menu.language'), 'data-menu="lang"', t('lang.next')));
    rows.push(row('book', t('menu.rules'), 'data-menu="rules"'));
    for (const extra of cfg.menuExtras || []) if (!extra.show || extra.show(s)) rows.push(row(extra.icon, extra.label(), `data-menu-extra="${cfg.menuExtras.indexOf(extra)}"`));
    rows.push(row('expand', t('menu.fullscreen'), 'data-menu="fullscreen"'));
    if (s && isHost() && playing) {
      rows.push(`<div class="menu-sep"></div>${s.paused ? row('play', t('menu.resume'), 'data-menu="resume"') : row('pause', t('menu.pause'), 'data-menu="pause"')}`);
      rows.push(row('stop', t('menu.end'), 'data-menu="end"'));
    }
    $('#menu-list').innerHTML = rows.join('');
    $('#menu-room').classList.toggle('hidden', !s);
    $('#menu-code').textContent = s?.code || '';
    $('.menu-leave').classList.toggle('hidden', !s);
  }

  async function copyInvite() {
    const url = inRoom() ? inviteUrl() : null;
    if (!url) return;
    await copyText(url);
    toast(t('invite.copied'), 'good', 1800);
  }

  // ---------- language ----------
  function relabel() {
    renderPrivacyPick();
    renderRoomList();
    renderAddresses();
    renderVoice();
    labelSettings();   // the options of the rules' lists are words too
    if (app.state) renderLobby(app.state);
    if (app.state?.game) renderPause(app.state);
    if (isOpen('menu')) renderMenu();
    renderRequests();
    const chat = $('#chat-list');
    chat.innerHTML = '';
    for (const m of app.chatMsgs) chat.appendChild(chatEl(m));
    chat.scrollTop = chat.scrollHeight;
    setFeedState('chat');
    clearLog();
    setFeedText();
    document.title = t(cfg.title);
    cfg.onRelabel?.();
  }

  // ---------- wiring ----------
  function wire() {
    // every press answers at once, under the finger: a soft tap (a touch of metal on gold)
    document.addEventListener('pointerdown', e => {
      const b = e.target.closest?.('.btn, .room-item, .seg label, .switch, .ttab, .partner, .pl');
      if (!b || b.disabled || b.matches(':disabled')) return;
      (b.classList.contains('primary') ? sfx.tapGold : sfx.tap)();
    });
    applyStatic();
    setFeedText();
    // only a game has rules of its own (the hub's sheet has the shared parts alone)
    $('#game-rules').classList.toggle('hidden', !has('rules.html'));
    buildSettings();
    onLangChange(relabel);

    // the name is shared with the other games on this server
    const nameInput = $('#name-input');
    nameInput.value = store.get(NAME) ?? store.get('uno.name') ?? store.get('ludo.name') ?? store.get('mono.name') ?? '';
    nameInput.addEventListener('change', () => store.set(NAME, nameInput.value.trim()));
    $('#btn-create').addEventListener('click', createRoom);
    $('#join-form').addEventListener('submit', e => { e.preventDefault(); joinRoom($('#code-input').value); });
    $('#code-input').addEventListener('input', e => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, ''); });
    nameInput.addEventListener('keydown', e => { if (e.key === 'Enter') ($('#code-input').value.length === 4 ? joinRoom($('#code-input').value) : createRoom()); });
    $('#pick-pin').addEventListener('input', e => { e.target.value = e.target.value.replace(/\D/g, ''); });
    const saved = store.get('gn.privacy', 'open');
    document.querySelector(`#screen-home input[name="pick"][value="${PRIVACY.includes(saved) ? saved : 'open'}"]`).checked = true;
    renderPrivacyPick();
    for (const input of $$('input[name="pick"]')) input.addEventListener('change', () => { store.set('gn.privacy', pickedPrivacy()); renderPrivacyPick(); });

    $('#room-list').addEventListener('click', e => {
      const join = e.target.closest('[data-join]');
      if (join) return joinRoom(join.dataset.join);
      if (e.target.closest('[data-rejoin]')) {
        const last = lastSession();
        if (last) enterRoom(last);
      }
    });

    $('#btn-add-bot').addEventListener('click', () => act('addBot'));
    $('#btn-start').addEventListener('click', () => act('start'));
    $('#btn-resume').addEventListener('click', () => act('pause', { on: false }));
    $('#lobby-players').addEventListener('click', e => {
      const k = e.target.closest('[data-kick]');
      if (k && confirmTap(k, t('confirm.sure'))) act('kick', { target: k.dataset.kick });
    });
    for (const input of $$('input[name="room-privacy"]')) {
      input.addEventListener('change', () => setPrivacy(input.value));
    }
    $('#btn-new-pin').addEventListener('click', startPinEdit);
    $('#pin-edit').addEventListener('submit', e => { e.preventDefault(); savePin(); });
    $('#pin-edit-cancel').addEventListener('click', endPinEdit);
    $('#pin-edit-input').addEventListener('input', e => { e.target.value = e.target.value.replace(/\D/g, ''); });

    document.addEventListener('click', e => {
      const answer = e.target.closest('[data-req-accept], [data-req-no]');
      if (answer) return act('request', { target: answer.dataset.reqAccept || answer.dataset.reqNo, accept: answer.hasAttribute('data-req-accept') });
      const copy = e.target.closest('[data-copy]');
      if (copy) { copyText(copy.dataset.copy).then(() => toast(t('toast.copied'), 'good', 1500)); return; }
      const host = e.target.closest('[data-host]');
      if (host) return act(host.dataset.host);
      // a dialog closes on its close button, or on a tap beside it (unless it must be answered)
      const closer = e.target.closest('[data-close]');
      const modal = e.target.classList?.contains('modal') ? e.target : closer?.closest('.modal');
      if (modal && (closer || e.target === modal) && !modal.hasAttribute('data-locked')) closeModal(modal.id.slice('modal-'.length));
    });

    // what the buttons of the shell and of the menu do
    document.addEventListener('click', e => {
      const btn = e.target.closest('[data-action]');
      if (!btn || btn.disabled) return;
      switch (btn.dataset.action) {
        case 'leave':
          if (game() && game().phase !== 'gameOver' && !confirmTap(btn, t('confirm.leave'))) return;
          closeAllModals();
          leaveRoom();
          break;
        case 'lang':
          setLang(getLang() === 'fr' ? 'en' : 'fr');
          toast(t('toast.lang'), 'good', 1500);
          break;
        case 'rules': closeAllModals(); openModal('rules'); break;
        case 'menu': renderMenu(); openModal('menu'); break;
        case 'chat': toggleDrawer(); break;
        case 'voice': if (voice.on) voice.toggleMute(); else voice.join(); break;
        case 'copy-invite': copyInvite(); break;
        case 'share': navigator.share?.({ title: document.title, url: inviteUrl() }).catch(() => {}); break;
        case 'cancel-join': giveUpAsking(); break;
        default: break;
      }
    });

    const menuAction = {
      'voice-join': () => { closeModal('menu'); voice.join(); },
      'voice-leave': () => { voice.leave(); renderMenu(); },
      lang: () => setLang(getLang() === 'fr' ? 'en' : 'fr'),
      rules: () => { closeModal('menu'); openModal('rules'); },
      fullscreen: () => {
        if (document.fullscreenElement) document.exitFullscreen?.();
        else document.documentElement.requestFullscreen?.().catch(() => toast(t('toast.fullscreenNA'), 'error'));
        closeModal('menu');
      },
      pause: () => { closeModal('menu'); act('pause', { on: true }); },
      resume: () => { closeModal('menu'); act('pause', { on: false }); },
      // ends the game for everyone: the button asks for a second tap
      end: e => { if (confirmTap(e.target.closest('[data-menu]'), t('confirm.end'))) { closeModal('menu'); act('lobby'); } },
    };
    $('#menu-list').addEventListener('click', e => {
      const btn = e.target.closest('[data-menu]');
      if (btn) menuAction[btn.dataset.menu]?.(e);
      const extra = e.target.closest('[data-menu-extra]');
      if (extra) { closeModal('menu'); cfg.menuExtras[Number(extra.dataset.menuExtra)].run(); }
    });
    $('#menu-list').addEventListener('change', e => {
      const input = e.target.closest('[data-menu-switch]');
      if (!input) return;
      if (input.dataset.menuSwitch === 'sound') { setMuted(!input.checked); if (!isMuted()) sfx.turn(); }
      else if (input.dataset.menuSwitch === 'fx') {
        setEffects(input.checked);
        toast(t(motion.reduced ? 'toast.fxOff' : 'toast.fxOn'), 'good', 1600);
      } else if (input.dataset.menuSwitch === 'mute') voice.toggleMute();
    });

    // the room's code
    $('#pin-form').addEventListener('submit', e => {
      e.preventDefault();
      const pin = $('#pin-input').value.trim();
      if (!PIN_RE.test(pin)) {
        $('#pin-error').textContent = t('privacy.badPin');
        return;
      }
      $('#pin-error').textContent = '';
      const resolve = app.pinResolve;
      app.pinResolve = null;
      resolve?.(pin);
    });
    $('#pin-input').addEventListener('input', e => { e.target.value = e.target.value.replace(/\D/g, ''); e.target.classList.remove('bad'); });

    $$('.drawer .tab').forEach(el => el.addEventListener('click', () => setDrawerTab(el.dataset.tab)));
    $('#chat-form').addEventListener('submit', e => {
      e.preventDefault();
      const input = $('#chat-input');
      const text = input.value.trim();
      if (!text) return;
      input.value = '';
      act('chat', { text });
    });
    $('#reactions').addEventListener('click', e => {
      const b = e.target.closest('[data-react]');
      if (b) act('react', { emoji: b.dataset.react });
    });

    // keyboard: Esc closes, V mic, T chat, Tab stays inside a dialog; the rest is the game's
    document.addEventListener('keydown', e => {
      if (e.target instanceof Element && e.target.matches('input, textarea, select') || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Escape') {
        if (cfg.onEscape?.()) return;
        const top = topModal();
        if (top && !top.hasAttribute('data-locked')) return closeModal(top.id.slice('modal-'.length));
        if (app.drawerOpen) toggleDrawer(false);
        return;
      }
      if (e.key === 'Tab') {
        const box = topModal()?.querySelector('.modal-box');
        if (!box) return;
        const stops = [...box.querySelectorAll('button, input, select, a[href], [tabindex="-1"]')].filter(el => !el.disabled && el.offsetParent !== null);
        const i = stops.indexOf(document.activeElement);
        if (e.shiftKey && (i <= 0)) { e.preventDefault(); stops.at(-1).focus(); }
        else if (!e.shiftKey && (i === -1 || i === stops.length - 1)) { e.preventDefault(); stops[0].focus(); }
        return;
      }
      const k = e.key.toLowerCase();
      if (k === 'v' && voice.on) return void voice.toggleMute();
      if (k === 't' && app.state) return void toggleDrawer();
      cfg.onKey?.(e);
    });

    window.addEventListener('pageshow', () => {
      // phones kill background connections: come back when the page does
      if (app.session && !app.usePolling && !app.es) connect();
    });
    document.addEventListener('visibilitychange', () => {
      keepAwake(document.body.dataset.screen === 'game');
      if (!document.hidden) document.title = t(cfg.title);
    });
  }

  function boot() {
    wire();
    loadInfo();
    document.title = t(cfg.title);
    const params = new URLSearchParams(location.search);
    const room = (params.get('room') || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
    const key = params.get('k');
    app.inviteKey = KEY_RE.test(key || '') ? key : '';
    showScreen('home');
    // a reload keeps the seat this tab had
    const tab = sessionStore.get(KEY);
    if (tab && tab.game === cfg.game && (!room || room === tab.code)) {
      app.session = tab;
      recheck();
      return;
    }
    if (room) {
      $('#code-input').value = room;
      if ($('#name-input').value) toast(t('toast.pressJoin', { code: room }), 'info', 3000);
      else {
        $('#name-input').focus();
        toast(t('toast.enterNameJoin', { code: room }), 'info', 3500);
      }
    }
  }

  boot();

  // What a game plays with.
  return {
    app, act, api, voice, game, me, member, isHost, nameOf, colorOf, hostName,
    toast, bubble, vibrate, voiceTag, confirmTap, errorMessage,
    openModal, closeModal, closeAllModals, isOpen, modalOpen,
    logLine, clearLog, speakerEls, keepAwake,
    setRound: text => { $('#g-round').textContent = text; },
    get session() { return app.session; },
    get state() { return app.state; },
    // while paused every clock on the page stands still at the moment of the pause
    get skew() { const p = app.state?.paused; return p ? p.at - Date.now() : app.skew; },
    get paused() { return Boolean(app.state?.paused); },
    enterRoom, leaveToHome, showScreen,
  };
}
