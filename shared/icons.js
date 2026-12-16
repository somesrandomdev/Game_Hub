// One icon set for every screen, drawn in code so the games work offline. 24 × 24, a 1.75 px
// stroke in the current colour: an icon takes the colour of whatever it sits in.

const PATHS = {
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  back: '<path d="M14.5 5.5L8 12l6.5 6.5"/>',
  'chevron-down': '<path d="M6 9.5l6 6 6-6"/>',
  'chevron-right': '<path d="M9.5 6l6 6-6 6"/>',
  chat: '<path d="M4 7a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3h-6.5L7 19.5V16a3 3 0 0 1-3-3z"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>',
  'mic-off': '<path d="M9 6.5a3 3 0 0 1 6 0V9M9 11v1.5a3 3 0 0 0 4.6 2.5M15 12V11"/><path d="M5.5 11.5a6.5 6.5 0 0 0 10.6 5M12 18v3M4.5 4.5l15 15"/>',
  headset: '<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="13" width="4.5" height="7" rx="2.2"/><rect x="16.5" y="13" width="4.5" height="7" rx="2.2"/>',
  lock: '<rect x="5" y="10.5" width="14" height="9.5" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
  unlock: '<rect x="5" y="10.5" width="14" height="9.5" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 7.6-1.7"/>',
  bell: '<path d="M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 2h-14zM10 20.5a2 2 0 0 0 4 0"/>',
  globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.3 3.8 5.2 3.8 8.5s-1.3 6.2-3.8 8.5c-2.5-2.3-3.8-5.2-3.8-8.5S9.5 5.8 12 3.5z"/>',
  volume: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4zM15.5 9a4.5 4.5 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>',
  'volume-off': '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4zM16 9.5l5 5M21 9.5l-5 5"/>',
  sparkles: '<path d="M11 4l1.7 4.3L17 10l-4.3 1.7L11 16l-1.7-4.3L5 10l4.3-1.7zM18.5 15.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8zM5.5 3l.6 1.5L7.5 5l-1.4.6L5.5 7 5 5.6 3.5 5 5 4.5z"/>',
  book: '<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11a1.5 1.5 0 0 1 1.5 1.5V20A1.5 1.5 0 0 0 11 18.5H4zM20 5.5A1.5 1.5 0 0 0 18.5 4H13a1.5 1.5 0 0 0-1.5 1.5V20a1.5 1.5 0 0 1 1.5-1.5h7z"/>',
  trophy: '<path d="M7 4h10v5.5a5 5 0 0 1-10 0zM7 6H4.5v1A3.5 3.5 0 0 0 8 10.5M17 6h2.5v1a3.5 3.5 0 0 1-3.5 3.5M12 14.5V18M8.5 20h7"/>',
  expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  logout: '<path d="M10 4H6.5A1.5 1.5 0 0 0 5 5.5v13A1.5 1.5 0 0 0 6.5 20H10M14.5 8l4 4-4 4M9 12h9.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 5.5h-9a2 2 0 0 0-2 2v9"/>',
  share: '<path d="M12 14.5V4M8 7.5L12 3.5l4 4M5.5 12.5v6A1.5 1.5 0 0 0 7 20h10a1.5 1.5 0 0 0 1.5-1.5v-6"/>',
  bot: '<rect x="5" y="8" width="14" height="11" rx="3"/><path d="M12 8V4.5M9 4.5h6M9.2 13.2v.6M14.8 13.2v.6M9.5 16.3h5"/>',
  users: '<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0M16 5.3a3.2 3.2 0 0 1 0 5.4M17.7 13.9A5.5 5.5 0 0 1 20.5 19"/>',
  crown: '<path d="M4 8.5l4 3.5 4-6 4 6 4-3.5-1.6 9.5H5.6z"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  stop: '<rect x="6.5" y="6.5" width="11" height="11" rx="2"/>',
  'signal-off': '<path d="M3 9.5a13.5 13.5 0 0 1 4-2.6M9 15.3a4 4 0 0 1 4.6-.7M6.5 12.4a8.5 8.5 0 0 1 3-1.8M12 19.5v0M14.5 7.6A13.5 13.5 0 0 1 21 9.5M17.5 12.4a8.5 8.5 0 0 1 2 1.4M4.5 4.5l15 15"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  refresh: '<path d="M19.5 12a7.5 7.5 0 0 1-13 5.1M4.5 12a7.5 7.5 0 0 1 13-5.1M17.5 3.5V7H14M6.5 20.5V17H10"/>',
  sort: '<path d="M7 5v14M4 16l3 3 3-3M15 19V5M12 8l3-3 3 3"/>',
  play: '<path d="M8 5.5v13l10-6.5z"/>',
  pause: '<rect x="7" y="5.5" width="3.5" height="13" rx="1"/><rect x="13.5" y="5.5" width="3.5" height="13" rx="1"/>',
  swap: '<path d="M5 9h13M14.5 5.5L18 9l-3.5 3.5M19 15H6M9.5 11.5L6 15l3.5 3.5"/>',
  house: '<path d="M4.5 11L12 4.5 19.5 11M6.5 9.5V19.5h11V9.5"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8v.5"/>',
  warning: '<path d="M12 4.5l9 15.5H3zM12 10.5v4M12 17.5v.5"/>',
};

// Same drawing rules for a game's own icons: svgIcon('<path …/>').
export const svgIcon = (body, cls = '') =>
  `<svg class="icon ${cls}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

export const icon = (name, cls = '') => svgIcon(PATHS[name] || '', cls);
export const hasIcon = name => name in PATHS;
