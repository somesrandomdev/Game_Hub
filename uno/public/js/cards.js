import { t } from './i18n.js';

// Bespoke vector card rendering: 100% inline SVG + CSS so the game works fully offline
// and scales crisply from 22px result previews up to 150px pile cards.

const svg = body => `<svg viewBox="0 0 100 100" aria-hidden="true">${body}</svg>`;

// Sculpted classic action symbols with rounded strokes for crisp card-print depth
const SKIP_SVG = svg(
  `<circle cx="50" cy="50" r="33" fill="none" stroke="currentColor" stroke-width="14.5"/>` +
  `<line x1="27" y1="73" x2="73" y2="27" stroke="currentColor" stroke-width="14.5" stroke-linecap="round"/>`
);

// Skip Everyone: bold skip ring wrapped by two sweeping return arrows
const SKIP_ALL_SVG = svg(
  `<circle cx="50" cy="50" r="21" fill="none" stroke="currentColor" stroke-width="10"/>` +
  `<line x1="36" y1="64" x2="64" y2="36" stroke="currentColor" stroke-width="10" stroke-linecap="round"/>` +
  `<path d="M50 9 A41 41 0 0 1 90.5 46" fill="none" stroke="currentColor" stroke-width="7.5" stroke-linecap="round"/>` +
  `<path d="M50 91 A41 41 0 0 1 9.5 54" fill="none" stroke="currentColor" stroke-width="7.5" stroke-linecap="round"/>` +
  `<path d="M81 39 L91.5 54 L99 37 Z" fill="currentColor"/>` +
  `<path d="M19 61 L8.5 46 L1 63 Z" fill="currentColor"/>`
);

// Flip: a light outlined card turning over into a solid filled card
const FLIP_SVG = svg(
  `<rect x="12" y="38" width="31" height="46" rx="6" fill="rgba(255,255,255,0.22)" stroke="currentColor" stroke-width="7.5" transform="rotate(-14 27 61)"/>` +
  `<rect x="57" y="38" width="31" height="46" rx="6" fill="currentColor" stroke="currentColor" stroke-width="2" transform="rotate(14 73 61)"/>` +
  `<path d="M23 30 Q50 5 76 26" fill="none" stroke="currentColor" stroke-width="7.5" stroke-linecap="round"/>` +
  `<path d="M64 13 L86 29 L62 34 Z" fill="currentColor"/>`
);

const REVERSE_SVG = svg(
  `<path d="M21 57 L21 41 Q21 29 33 29 L69 29" fill="none" stroke="currentColor" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>` +
  `<path d="M61 13 L82 29 L61 45 Z" fill="currentColor"/>` +
  `<path d="M79 43 L79 59 Q79 71 67 71 L31 71" fill="none" stroke="currentColor" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>` +
  `<path d="M39 55 L18 71 L39 87 Z" fill="currentColor"/>`
);

// Mini-card builder for Draw 1 / 2 / 5 / Wild +2 / Wild +4 / Wild Draw Color artwork.
// Every mini card has a crisp print shadow, laminated white frame, dark hairline, colored face,
// and an angled white oval gleam just like real Mattel UNO tabletop cards.
function miniCard(x, y, rot, fill, { scale = 1, fill2 = null } = {}) {
  const face = fill2
    ? `<rect x="-12" y="-20" width="24" height="40" rx="3" fill="${fill}"/>` +
      `<path d="M-10.8 19.6 L11.5 -19.2 Q12 -18.5 12 -17 L12 17 A3 3 0 0 1 9 20 L-9 20 Q-10.2 20 -10.8 19.6 Z" fill="${fill2}"/>`
    : `<rect x="-12" y="-20" width="24" height="40" rx="3" fill="${fill}"/>`;
  return (
    `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${scale})">` +
    `<rect x="-13.5" y="-21" width="31" height="47" rx="5.2" fill="rgba(0,0,0,0.22)"/>` +
    `<rect x="-15.5" y="-23.5" width="31" height="47" rx="5.2" fill="#ffffff" stroke="#1d1d1f" stroke-width="2.4"/>` +
    face +
    `<ellipse cx="0" cy="0" rx="8.6" ry="14.5" transform="rotate(26)" fill="rgba(255,255,255,0.28)"/>` +
    `<path d="M-8 -16 H4" stroke="rgba(255,255,255,0.48)" stroke-width="2" stroke-linecap="round"/>` +
    `</g>`
  );
}

// Crisp rounded pill badge used on +1 / +5 / Wild +2 where the count reinforces the card fan
function countBadge(label, x = 50, y = 76) {
  const w = label.length > 1 ? 38 : 26;
  return (
    `<g transform="translate(${x} ${y})">` +
    `<rect x="${-w / 2}" y="-12" width="${w}" height="24" rx="12" fill="#1d1d1f" stroke="#ffffff" stroke-width="3.2"/>` +
    `<text x="0" y="6.5" text-anchor="middle" font-size="18" font-weight="900" fill="#ffffff" font-family="system-ui,-apple-system,sans-serif" letter-spacing="-0.8">${label}</text>` +
    `</g>`
  );
}

// Fanned card-stock center artwork for every draw card
const DRAW1_SVG = svg(
  miniCard(50, 46, -9, 'var(--sym-fill, var(--cc))', { scale: 1.05 }) +
  countBadge('+1', 50, 79)
);

const DRAW2_SVG = svg(
  miniCard(38, 56, -15, 'var(--sym-fill, var(--cc))', { scale: 1.04 }) +
  miniCard(62, 43, 12, 'var(--sym-fill, var(--cc))', { scale: 1.04 })
);

const DRAW5_SVG = svg(
  miniCard(27, 56, -28, 'var(--sym-fill, var(--cc))', { scale: 0.78 }) +
  miniCard(38, 46, -14, 'var(--sym-fill, var(--cc))', { scale: 0.78 }) +
  miniCard(50, 41, 0, 'var(--sym-fill, var(--cc))', { scale: 0.80 }) +
  miniCard(62, 46, 14, 'var(--sym-fill, var(--cc))', { scale: 0.78 }) +
  miniCard(73, 56, 28, 'var(--sym-fill, var(--cc))', { scale: 0.78 }) +
  countBadge('+5', 50, 78)
);

const WILD2_SVG = svg(
  miniCard(38, 54, -15, '#e5322d', { scale: 1.0, fill2: '#f5c400' }) +
  miniCard(62, 42, 12, '#28a745', { scale: 1.0, fill2: '#1273de' }) +
  countBadge('+2', 50, 79)
);

const WILD4_SVG = svg(
  miniCard(29, 57, -18, '#28a745', { scale: 0.84 }) +
  miniCard(46, 35, -5, '#e5322d', { scale: 0.84 }) +
  miniCard(70, 45, 13, '#1273de', { scale: 0.84 }) +
  miniCard(54, 65, 4, '#f5c400', { scale: 0.84 })
);

const WILD_COLOR_SVG = svg(
  miniCard(29, 57, -18, '#0ea5a5', { scale: 0.82 }) +
  miniCard(46, 35, -5, '#e8389a', { scale: 0.82 }) +
  miniCard(70, 45, 13, '#7b3fc4', { scale: 0.82 }) +
  miniCard(54, 65, 4, '#f2711c', { scale: 0.82 }) +
  `<g transform="translate(50 50)">` +
  `<circle r="15" fill="#1d1d1f" stroke="#ffffff" stroke-width="3.2"/>` +
  `<path d="M-7 0 H7 M0 -7 V7" stroke="#ffffff" stroke-width="4.2" stroke-linecap="round"/>` +
  `</g>`
);

// Glossy 4-quadrant tilted UNO wheel for Wild cards (light & dark sides)
function wildWheelSvg(dark) {
  const [tl, tr, br, bl] = dark
    ? ['#e8389a', '#7b3fc4', '#0ea5a5', '#f2711c']
    : ['#e5322d', '#1273de', '#28a745', '#f5c400'];
  return (
    `<svg class="wheel-svg" viewBox="0 0 100 100" aria-hidden="true">` +
    `<ellipse cx="51.5" cy="53" rx="35.5" ry="45.5" transform="rotate(32 51.5 53)" fill="rgba(0,0,0,0.30)"/>` +
    `<g transform="rotate(32 50 50)">` +
    `<path d="M50 50 L16 50 A34 44 0 0 1 50 6 Z" fill="${tl}"/>` +
    `<path d="M50 50 L50 6 A34 44 0 0 1 84 50 Z" fill="${tr}"/>` +
    `<path d="M50 50 L84 50 A34 44 0 0 1 50 94 Z" fill="${br}"/>` +
    `<path d="M50 50 L50 94 A34 44 0 0 1 16 50 Z" fill="${bl}"/>` +
    `<line x1="16" y1="50" x2="84" y2="50" stroke="rgba(255,255,255,0.26)" stroke-width="1.2"/>` +
    `<line x1="50" y1="6" x2="50" y2="94" stroke="rgba(255,255,255,0.26)" stroke-width="1.2"/>` +
    `<path d="M24 34 Q36 13 62 18 Q45 25 29 41 Z" fill="rgba(255,255,255,0.30)"/>` +
    `</g>` +
    `<ellipse cx="50" cy="50" rx="34" ry="44" transform="rotate(32 50 50)" fill="none" stroke="#ffffff" stroke-width="5"/>` +
    `<ellipse cx="50" cy="50" rx="36.2" ry="46.2" transform="rotate(32 50 50)" fill="none" stroke="${dark ? 'rgba(255,255,255,0.28)' : 'rgba(29,29,31,0.55)'}" stroke-width="1.6"/>` +
    `</svg>`
  );
}

const WILD_WHEEL_LIGHT = wildWheelSvg(false);
const WILD_WHEEL_DARK = wildWheelSvg(true);

// Tiny 4-color mini-wheels for Wild corners and Wild Draw Color badges
const MINI_WILD = '<i class="mini-wild" aria-hidden="true"></i>';
const MINI_WHEEL_CORNER = dark => `<i class="mini-wild corner-wheel${dark ? ' dark' : ''}" aria-hidden="true"></i>`;

// Blank cards: one mark per effect, on the card, in the effect picker and in the lobby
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
  red: '#e5322d', yellow: '#f7c600', green: '#28a745', blue: '#1273de',
  // UNO Flip dark side
  pink: '#e8389a', teal: '#0ea5a5', orange: '#f2711c', purple: '#7b3fc4',
};

const PLUS = { draw1: '+1', draw2: '+2', wild2: '+2', wild4: '+4', draw5: '+5', wildColor: `<span class="plus-wild">+${MINI_WILD}</span>` };
const DRAW_ART = {
  draw1: DRAW1_SVG,
  draw2: DRAW2_SVG,
  draw5: DRAW5_SVG,
  wild2: WILD2_SVG,
  wild4: WILD4_SVG,
  wildColor: WILD_COLOR_SVG,
};

export function cardName(card) {
  return card ? t('cardName', card) : '';
}

function centerSymbol(card, dark) {
  switch (card.value) {
    case 'skip': return `<span class="sym ci">${SKIP_SVG}</span>`;
    case 'reverse': return `<span class="sym ci">${REVERSE_SVG}</span>`;
    case 'skipAll': return `<span class="sym ci">${SKIP_ALL_SVG}</span>`;
    case 'flip': return `<span class="sym ci">${FLIP_SVG}</span>`;
    case 'wild': return `<span class="sym wheel-wrap">${dark ? WILD_WHEEL_DARK : WILD_WHEEL_LIGHT}</span>`;
    case 'blank': return `<span class="sym blank-mark">${blankGlyph(effectOf(card))}</span>`;
    default: {
      if (DRAW_ART[card.value]) return `<span class="sym fan-art v-${card.value}-art">${DRAW_ART[card.value]}</span>`;
      const ul = card.value === '6' || card.value === '9' ? ' ul' : '';
      return `<span class="sym num${ul}"><span class="glyph">${card.value}</span></span>`;
    }
  }
}

function cornerSymbol(card, dark) {
  switch (card.value) {
    case 'skip': return `<i class="ci">${SKIP_SVG}</i>`;
    case 'reverse': return `<i class="ci">${REVERSE_SVG}</i>`;
    case 'skipAll': return `<i class="ci">${SKIP_ALL_SVG}</i>`;
    case 'flip': return `<i class="ci">${FLIP_SVG}</i>`;
    case 'wild': return MINI_WHEEL_CORNER(dark);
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
  const corner = cornerSymbol(card, dark);
  el.innerHTML =
    `<span class="corner tl">${corner}</span>` +
    `<span class="oval${card.color === 'wild' && card.value !== 'blank' ? ' wheel' : ''}"></span>` +
    centerSymbol(card, dark) +
    `<span class="corner br">${corner}</span>`;
  return el;
}

export function createBack() {
  const el = document.createElement('div');
  el.className = 'card back';
  el.innerHTML = '<span class="back-frame"></span><span class="oval"></span><span class="logo">UNO</span>';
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
