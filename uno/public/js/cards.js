import { t } from './i18n.js';

// Card rendering: everything is CSS + inline SVG so the game works fully offline.

const SKIP_SVG = `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="34" fill="none" stroke="currentColor" stroke-width="14"/><line x1="26" y1="74" x2="74" y2="26" stroke="currentColor" stroke-width="14" stroke-linecap="round"/></svg>`;
// Skip Everyone: the skip sign inside a ring of arrows
const SKIP_ALL_SVG = `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="22" fill="none" stroke="currentColor" stroke-width="10"/><line x1="35" y1="65" x2="65" y2="35" stroke="currentColor" stroke-width="10" stroke-linecap="round"/><path d="M50 6 A44 44 0 0 1 94 50" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round"/><path d="M50 94 A44 44 0 0 1 6 50" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round"/><path d="M86 38 L94 54 L100 38 Z" fill="currentColor"/><path d="M14 62 L6 46 L0 62 Z" fill="currentColor"/></svg>`;
// Flip: an empty card turning over into a full one, like the real card's icon
const FLIP_SVG = `<svg viewBox="0 0 100 100" aria-hidden="true"><rect x="12" y="36" width="32" height="48" rx="6" fill="none" stroke="currentColor" stroke-width="8" transform="rotate(-12 28 60)"/><rect x="56" y="36" width="32" height="48" rx="6" fill="currentColor" transform="rotate(12 72 60)"/><path d="M22 28 Q50 2 76 24" fill="none" stroke="currentColor" stroke-width="8" stroke-linecap="round"/><path d="M66 12 L86 30 L62 34 Z" fill="currentColor"/></svg>`;
// Wild Draw Color: a little four-color card after the plus
const MINI_WILD = '<i class="mini-wild" aria-hidden="true"></i>';
const REVERSE_SVG = `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M22 58 L22 40 Q22 28 34 28 L70 28" fill="none" stroke="currentColor" stroke-width="11" stroke-linecap="round"/><path d="M62 14 L80 28 L62 42 Z" fill="currentColor"/><path d="M78 42 L78 60 Q78 72 66 72 L30 72" fill="none" stroke="currentColor" stroke-width="11" stroke-linecap="round"/><path d="M38 58 L20 72 L38 86 Z" fill="currentColor"/></svg>`;

// Blank cards: one mark per effect, on the card, in the effect picker and in the lobby
const svg = body => `<svg viewBox="0 0 100 100" aria-hidden="true">${body}</svg>`;
const ARROW = 'fill="none" stroke="currentColor" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"';
const BLANK_SVG = {
  swapWith: svg(`<path d="M16 34 H74" ${ARROW}/><path d="M64 18 L84 34 L64 50 Z" fill="currentColor"/><path d="M84 66 H26" ${ARROW}/><path d="M36 50 L16 66 L36 82 Z" fill="currentColor"/>`),
  rotateHands: svg(`<path d="M80 50 A30 30 0 1 1 62 22.5" ${ARROW}/><path d="M52 8 L76 22 L54 38 Z" fill="currentColor"/>`),
  shuffleHands: svg(`<path d="M12 30 H30 C50 30 50 70 70 70 H76" ${ARROW}/><path d="M12 70 H30 C50 70 50 30 70 30 H76" ${ARROW}/><path d="M72 16 L92 30 L72 44 Z" fill="currentColor"/><path d="M72 56 L92 70 L72 84 Z" fill="currentColor"/>`),
  again: svg(`<path d="M74 76 H44 A22 22 0 0 1 44 32 H70" ${ARROW}/><path d="M64 14 L88 32 L64 50 Z" fill="currentColor"/>`),
};
const USERS_SVG = svg('<circle cx="50" cy="30" r="12" fill="currentColor"/><path d="M28 66 a22 18 0 0 1 44 0 Z" fill="currentColor"/><circle cx="20" cy="40" r="9" fill="currentColor"/><path d="M4 70 a16 14 0 0 1 32 0 Z" fill="currentColor"/><circle cx="80" cy="40" r="9" fill="currentColor"/><path d="M64 70 a16 14 0 0 1 32 0 Z" fill="currentColor"/>');
const BLANK_TEXT = { choice: '?!', draw20: '+20', allDraw4: '+4' };

let blankRule = 'choice';
// what the blank cards in this game do (a card already played carries its own effect)
export function setBlankRule(rule) { blankRule = rule || 'choice'; }

// The big mark of an effect: text, an arrow drawing, or +4 over a little crowd
export function blankGlyph(effect) {
  if (effect === 'allDraw4') return `<span class="bx bx-all"><b>+4</b>${USERS_SVG}</span>`;
  if (BLANK_TEXT[effect]) return `<span class="bx bx-text${effect === 'draw20' ? ' wide' : ''}">${BLANK_TEXT[effect]}</span>`;
  return `<span class="bx bx-svg">${BLANK_SVG[effect] || ''}</span>`;
}
const blankCorner = effect => BLANK_TEXT[effect] || `<i class="ci">${BLANK_SVG[effect] || ''}</i>`;
const effectOf = card => card.effect || blankRule;

export const COLOR_HEX = {
  red: '#e5322d', yellow: '#f7c600', green: '#2fa84f', blue: '#1f78d1',
  // UNO Flip dark side
  pink: '#e8389a', teal: '#14a3a3', orange: '#f2711c', purple: '#7b3fc4',
};

const PLUS = { draw1: '+1', draw2: '+2', wild2: '+2', wild4: '+4', draw5: '+5', wildColor: `<span class="plus-wild">+${MINI_WILD}</span>` };

export function cardName(card) {
  return card ? t('cardName', card) : '';
}

function centerSymbol(card) {
  switch (card.value) {
    case 'skip': return `<span class="sym ci">${SKIP_SVG}</span>`;
    case 'reverse': return `<span class="sym ci">${REVERSE_SVG}</span>`;
    case 'skipAll': return `<span class="sym ci">${SKIP_ALL_SVG}</span>`;
    case 'flip': return `<span class="sym ci">${FLIP_SVG}</span>`;
    case 'wild': return '';
    case 'blank': return `<span class="sym blank-mark">${blankGlyph(effectOf(card))}</span>`;
    default: {
      if (PLUS[card.value]) return `<span class="sym plus">${PLUS[card.value]}</span>`;
      const ul = card.value === '6' || card.value === '9' ? ' ul' : '';
      return `<span class="sym${ul}">${card.value}</span>`;
    }
  }
}

function cornerSymbol(card) {
  switch (card.value) {
    case 'skip': return `<i class="ci">${SKIP_SVG}</i>`;
    case 'reverse': return `<i class="ci">${REVERSE_SVG}</i>`;
    case 'skipAll': return `<i class="ci">${SKIP_ALL_SVG}</i>`;
    case 'flip': return `<i class="ci">${FLIP_SVG}</i>`;
    case 'wild': return 'W';
    case 'blank': return blankCorner(effectOf(card));
    default: return PLUS[card.value] || card.value;
  }
}

// UNO Flip: which side is up right now. A colored card says which side it's from by
// its color; a plain Wild exists on both, so `dark` can be passed for the other side.
const DARK = new Set(['pink', 'teal', 'orange', 'purple', 'wildColor']);
let darkUp = false;
export function setSide(side) { darkUp = side === 'dark'; }

export function createCard(card, dark = card.color === 'wild' && card.value === 'wild' ? darkUp : DARK.has(card.color) || DARK.has(card.value)) {
  const el = document.createElement('div');
  el.className = `card face c-${card.color} v-${card.value}${dark ? ' dark' : ''}${card.value === 'blank' ? ` fx-${effectOf(card)}` : ''}`;
  el.dataset.id = card.id;
  el.setAttribute('role', 'img');
  el.setAttribute('aria-label', card.value === 'blank' ? `${cardName(card)}: ${t(`blank.${effectOf(card)}`)}` : cardName(card));
  const corner = cornerSymbol(card);
  el.innerHTML =
    `<span class="corner tl">${corner}</span>` +
    `<span class="oval${card.color === 'wild' && card.value !== 'blank' ? ' wheel' : ''}"></span>` +
    centerSymbol(card) +
    `<span class="corner br">${corner}</span>`;
  return el;
}

export function createBack() {
  const el = document.createElement('div');
  el.className = 'card back';
  el.innerHTML = '<span class="oval"></span><span class="logo">UNO</span>';
  return el;
}

const COLOR_ORDER = { red: 0, yellow: 1, green: 2, blue: 3, pink: 0, teal: 1, orange: 2, purple: 3, wild: 4 };
const VALUE_ORDER = v => (isNaN(Number(v))
  ? { skip: 10, skipAll: 10, reverse: 11, flip: 12, draw1: 13, draw2: 13, draw5: 13, wild: 14, wild2: 15, wild4: 15, wildColor: 15, blank: 16 }[v] ?? 16
  : Number(v));

export function sortHand(hand, mode) {
  const list = hand.slice();
  if (mode === 'color') {
    list.sort((a, b) => COLOR_ORDER[a.color] - COLOR_ORDER[b.color] || VALUE_ORDER(a.value) - VALUE_ORDER(b.value) || a.id - b.id);
  } else if (mode === 'value') {
    list.sort((a, b) => VALUE_ORDER(a.value) - VALUE_ORDER(b.value) || COLOR_ORDER[a.color] - COLOR_ORDER[b.color] || a.id - b.id);
  }
  return list; // 'none' keeps the order cards were drawn in
}

// Stable pseudo-random tilt so the discard pile looks tossed but doesn't jitter on re-render.
export function tiltFor(id) {
  const x = Math.sin(id * 12.9898) * 43758.5453;
  return ((x - Math.floor(x)) - 0.5) * 30;
}
