// Game Night hub: pick a game, or jump into a friend's room whatever it's playing.

import { addStrings, t, has, setLang, getLang, onLangChange, applyStatic } from '/shared/i18n.js';
import { STRINGS } from './strings.js';
import { icon } from '/shared/icons.js';
import { esc, copyText } from '/shared/util.js';
import { toast } from '/shared/fx.js';
import { qrSvg } from '/shared/qr.js';
import { sfx } from '/shared/sound.js';

// every press answers under the finger, as in the games
document.addEventListener('pointerdown', e => {
  const b = e.target.closest?.('.btn, .game-card, .room-item');
  if (b && !b.disabled) (b.classList.contains('primary') || b.classList.contains('game-card') ? sfx.tapGold : sfx.tap)();
});

const $ = (sel, root = document) => root.querySelector(sel);

addStrings(STRINGS);

// the games' names shown on room tags
const GAME_NAMES = { uno: 'UNO', monopoly: 'Monopoly', ludo: 'Ludo', checkers: 'Les Dames', morpion3: '3 Pions', undercover: 'Undercover' };
const PRIVACY_ICON = { locked: 'lock', approval: 'bell' };

let info = null;
let rooms = null;   // null until the server answered

async function loadInfo() {
  try { info = await (await fetch('/api/info')).json(); } catch { info = null; }
  renderAddresses();
  // the online link takes a few seconds to open (and changes if it reconnects)
  if (info?.online) setTimeout(loadInfo, info.publicUrl ? 30000 : 3000);
}

// Every way into the site: the online link first, then this computer's own addresses.
function addressList() {
  const port = info?.port || location.port || 80;
  const pub = info?.publicUrl;
  // someone who came in through the online link can't use the host's own addresses
  const viaPublic = pub && location.origin === new URL(pub).origin;
  const lan = viaPublic ? [] : (info?.addresses || []).map(a => ({ url: `http://${a.address}:${port}/`, iface: a.iface, weak: a.address.startsWith('169.254.') }));
  return {
    list: pub ? [{ url: `${pub}/`, iface: t('addr.online'), online: true }, ...lan] : lan,
    pending: Boolean(info?.online && !pub),
    here: { url: `${location.origin}/`, iface: '' },
  };
}

function addressHtml(a) {
  return `
    <div class="addr${a.weak ? ' weak' : ''}${a.online ? ' online' : ''}">
      <div><a href="${esc(a.url)}" target="_blank" rel="noopener">${esc(a.url.replace(/^https?:\/\//, ''))}</a><small>${esc(a.iface)}${a.weak ? ` · ${esc(t('addr.weak'))}` : ''}</small></div>
      <button class="btn ghost sm" data-copy="${esc(a.url)}" type="button" data-i18n-title="btn.copy">${icon('copy')}</button>
    </div>`;
}

function renderAddresses() {
  const box = $('#addresses');
  if (!info) return;
  const { list, pending, here } = addressList();
  let html = pending ? `<div class="addr pending"><small>${esc(t('addr.onlineWait'))}</small></div>` : '';
  html += list.length ? list.map(addressHtml).join('') : addressHtml(here) + `<p class="muted small addr-none">${esc(t('addr.none'))}</p>`;
  box.innerHTML = html;
  applyStatic(box);
  // the code leads to the hub: from there, every game
  const qrUrl = list.find(a => !a.weak)?.url;
  const qr = $('#hub-qr');
  qr.classList.toggle('hidden', !qrUrl);
  if (qrUrl && qr.dataset.url !== qrUrl) {
    qr.dataset.url = qrUrl;
    qr.querySelector('.qr-img').innerHTML = qrSvg(qrUrl);
  }
}

async function pollRooms() {
  if (document.hidden) return;
  try { rooms = (await (await fetch('/api/rooms')).json()).rooms; } catch { rooms = null; }
  renderRooms();
  renderLiveChips();
}

// Each card says how many rooms are open in that game right now.
function renderLiveChips() {
  for (const chip of document.querySelectorAll('.game-card .chip.live')) {
    const n = (rooms || []).filter(r => r.game === chip.closest('.game-card').dataset.game && r.status !== 'finished').length;
    chip.classList.toggle('hidden', !n);
    if (n) chip.innerHTML = `${icon('users', 'sm')}<span>${esc(t('game.rooms', { n }))}</span>`;
  }
}

function renderRooms() {
  const items = [];
  for (const r of rooms || []) {
    const private_ = PRIVACY_ICON[r.privacy] ? r.privacy : '';
    items.push(`<button class="room-item" data-room="${esc(r.code)}" data-game="${esc(r.game)}" type="button">
      <span class="room-main"><span class="room-tags"><span class="game-tag ${esc(r.game)}">${esc(GAME_NAMES[r.game] || r.game)}</span><b>${esc(r.code)}</b></span>
      <small>${esc(t('join.desc', { host: r.host, n: r.players, max: r.max }))}</small></span>
      <span class="room-side">${private_ ? `<span class="room-privacy">${icon(PRIVACY_ICON[private_])}${esc(t(`rooms.privacy.${private_}`))}</span>` : ''}<span class="status ${r.status}">${esc(t(`rooms.status.${r.status}`))}</span></span>
    </button>`);
  }
  if (!items.length) {
    const text = rooms ? t('rooms.empty') : t('err.connection');
    items.push(`<div class="empty">${icon(rooms ? 'users' : 'signal-off')}<span>${esc(text)}</span></div>`);
  }
  $('#room-list').innerHTML = `<h3 class="caption" data-i18n="rooms.open"></h3>${items.join('')}`;
  applyStatic($('#room-list'));
}

const goTo = (game, code) => { location.href = `/${encodeURIComponent(game)}/?room=${encodeURIComponent(code)}`; };

async function joinCode(raw) {
  const code = String(raw || '').trim().toUpperCase();
  if (!/^[A-Z]{4}$/.test(code)) { toast(t('toast.codeLength'), 'error'); return; }
  try {
    const res = await fetch(`/api/room?code=${code}`);
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      toast(has(`err.${data?.code}`) ? t(`err.${data.code}`, data.params || {}) : t('err.requestFailed', { status: res.status }), 'error');
      return;
    }
    goTo(data.game, code);
  } catch { toast(t('err.connection'), 'error'); }
}

const renderAll = () => { renderRooms(); renderLiveChips(); renderAddresses(); };

document.querySelector('[data-action="lang"]').addEventListener('click', () => setLang(getLang() === 'en' ? 'fr' : 'en'));
$('#join-form').addEventListener('submit', e => { e.preventDefault(); joinCode($('#code-input').value); });
$('#code-input').addEventListener('input', e => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, ''); });
document.addEventListener('click', async e => {
  const room = e.target.closest('[data-room]');
  if (room) return goTo(room.dataset.game, room.dataset.room);
  const copy = e.target.closest('[data-copy]');
  if (copy) { await copyText(copy.dataset.copy); toast(t('toast.copied'), 'good', 1500); }
});
document.addEventListener('visibilitychange', () => { if (!document.hidden) pollRooms(); });
onLangChange(renderAll);

// one icon set, drawn in code
for (const el of document.querySelectorAll('[data-icon]')) el.innerHTML = icon(el.dataset.icon);
document.title = 'Game Night';
applyStatic();
loadInfo();
pollRooms();
setInterval(pollRooms, 3000);

// an invite link to a room that's gone ends up here
const missing = new URLSearchParams(location.search).get('room');
if (missing) {
  toast(t('err.roomNotFound', { code: missing.toUpperCase().slice(0, 4) }), 'error', 3500);
  history.replaceState(null, '', '/');
}
