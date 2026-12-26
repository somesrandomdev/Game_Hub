// Visual effects: toasts and speech bubbles (game-feel effects live in vfx.js), and the
// player's "calm" choice, which every game shares.

// Effects are on for everyone until the player turns them off with the Effects switch in the
// menu (remembered per device, for all games: the key keeps its old UNO name). A device that
// asks for reduced motion still gets them, gently: no screen shake, no flashes, no long
// flights across the screen (motion.gentle); bursts, callouts and sounds stay.
const systemCalm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let stored = null;
try { stored = localStorage.getItem('gn.fx') ?? localStorage.getItem('uno.fx'); } catch { /* storage blocked */ }
export const motion = { reduced: stored === 'off', gentle: systemCalm };
const mark = () => {
  document.documentElement.classList.toggle('calm', motion.reduced);
  document.documentElement.classList.toggle('gentle', !motion.reduced && motion.gentle);
};
mark();

export function setEffects(on) {
  motion.reduced = !on;
  mark();
  try { localStorage.setItem('gn.fx', on ? 'on' : 'off'); } catch { /* ignore */ }
}

export function toast(text, kind = 'info', ms = 2600) {
  const box = document.getElementById('toasts');
  const t = document.createElement('div');
  t.className = `toast ${kind}`;
  t.textContent = text;
  box.appendChild(t);
  while (box.children.length > 4) box.firstChild.remove();
  setTimeout(() => {
    t.classList.add('out');
    setTimeout(() => t.remove(), 300);
  }, ms);
  return t;   // for whoever needs to take it back
}

// Floating label above an element (UNO!, Skipped, emoji reactions...). `on` puts it over the
// element itself: for a die, whose face the label repeats, and above which there is only
// something worth seeing.
export function bubble(anchor, text, kind = '', placement = 'auto') {
  if (!anchor) return;
  const r = anchor.getBoundingClientRect();
  if (!r.width) return;
  const b = document.createElement('div');
  b.className = `bubble ${kind}`;
  b.textContent = text;
  document.body.appendChild(b);
  const w = b.offsetWidth;
  const h = b.offsetHeight;
  const half = w / 2;
  // Above what it names, as long as the top bar leaves room for it (each screen has its own
  // bar; the hidden ones measure nothing).
  const barEl = [...document.querySelectorAll('.topbar')].find(el => el.getBoundingClientRect().height > 0);
  const bar = (barEl?.getBoundingClientRect().bottom ?? 0) + 4;
  if (placement !== 'on' && r.top - h - 6 >= bar) {
    // an anchor near a screen edge must not push its label off screen
    b.style.left = `${Math.max(half + 8, Math.min(innerWidth - half - 8, r.left + r.width / 2))}px`;
    b.style.top = `${r.top}px`;
  } else if (r.width >= 28) {
    // No room above a seat (a phone held sideways): the label takes its place for a moment.
    // Set beside it, it would lie over the next player and read as theirs.
    b.classList.add('on');
    b.style.left = `${Math.max(half + 8, Math.min(innerWidth - half - 8, r.left + r.width / 2))}px`;
    b.style.top = `${Math.max(bar + h / 2, r.top + r.height / 2)}px`;
  } else {
    // No room above a small thing (a token, a piece): beside it, so it stays in view. Over
    // the bar it would cover the room and the round, and look like a mistake.
    const flip = r.right + 10 + w > innerWidth - 8;
    b.classList.add('beside');
    if (flip) b.classList.add('flip');
    b.style.left = `${flip ? Math.max(w + 8, r.left - 10) : Math.min(innerWidth - w - 8, r.right + 10)}px`;
    b.style.top = `${Math.max(bar + h / 2, r.top + r.height / 2)}px`;
  }
  setTimeout(() => b.remove(), 1800);
}

export function vibrate(pattern) {
  // a page nobody has tapped on yet (one that was just reloaded) isn't allowed to: the
  // browser would refuse it and say so in its console
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
  try { navigator.vibrate?.(pattern); } catch { /* not supported */ }
}
