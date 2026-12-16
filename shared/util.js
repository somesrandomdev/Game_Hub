// Small things every page needs.

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const sleep = ms => new Promise(r => setTimeout(r, ms));

// Text that goes into HTML: names and chat are escaped before they reach a template.
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// A colour the server chose for a player, or grey if it isn't one.
export const safeColor = c => (/^#[0-9a-f]{3,8}$/i.test(c || '') ? c : '#8a8a8a');
export const cap = str => str.charAt(0).toUpperCase() + str.slice(1);

// localStorage and sessionStorage, when the browser lets us have them.
export const store = {
  get(key, fallback) {
    try { const v = localStorage.getItem(key); return v == null ? fallback : JSON.parse(v); } catch { return fallback; }
  },
  set(key, value) {
    try {
      if (value == null) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(value));
    } catch { /* storage blocked */ }
  },
};
export const sessionStore = {
  get(key) {
    try { const v = sessionStorage.getItem(key); return v ? JSON.parse(v) : null; } catch { return null; }
  },
  set(key, value) {
    try { sessionStorage.setItem(key, JSON.stringify(value)); } catch { /* storage blocked */ }
  },
  remove(key) {
    try { sessionStorage.removeItem(key); } catch { /* storage blocked */ }
  },
};

// This browser, as far as the server is concerned: lets it tell players apart without keeping
// anything about them (a kick or a "no" sticks to this, not to a name anyone can retype).
export function deviceId() {
  try {
    let id = localStorage.getItem('gn.device');
    if (!id) {
      id = crypto.randomUUID ? crypto.randomUUID() : `${Date.now().toString(16)}-${Math.random().toString(16).slice(2)}`;
      localStorage.setItem('gn.device', id);
    }
    return id;
  } catch { return null; }
}

// A round token with a player's first letter. Bots get a small badge.
export function avatarHtml(m, cls = '') {
  if (!m) return '<span class="avatar">?</span>';
  const initial = esc([...m.name][0] || '?');
  return `<span class="avatar ${cls}" style="--av:${safeColor(m.color)}">${initial}${m.isBot ? '<i class="av-bot" aria-hidden="true"><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="8" width="14" height="11" rx="3"/><path d="M12 8V4.5M9 4.5h6"/></svg></i>' : ''}</span>`;
}

// A destructive button asks for a second tap instead of a dialog: it shows `prompt`, and goes
// back to what it showed if the second tap doesn't come.
const confirmTaps = new WeakMap();
export function confirmTap(btn, prompt) {
  const pending = confirmTaps.get(btn);
  if (pending) {
    clearTimeout(pending.timer);
    confirmTaps.delete(btn);
    btn.innerHTML = pending.original;
    return true;
  }
  const original = btn.innerHTML;
  btn.textContent = prompt;
  confirmTaps.set(btn, { original, timer: setTimeout(() => { btn.innerHTML = original; confirmTaps.delete(btn); }, 3000) });
  return false;
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    // the clipboard API needs https or localhost: fall back for plain LAN addresses
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.cssText = 'position:fixed;opacity:0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch { /* ignore */ }
    ta.remove();
  }
}
