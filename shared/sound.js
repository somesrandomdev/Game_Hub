// Tiny Web Audio synth: every sound is generated, no audio files needed. One synth for every
// game; each game plays the handful of sounds it needs.

let ctx = null;
let master = null;
let muted = false;
try { muted = (localStorage.getItem('gn.muted') ?? localStorage.getItem('uno.muted')) === '1'; } catch { /* storage blocked */ }

function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    // Everything goes through one chain: a gentle compressor so a burst of sounds never
    // clips, and a short room (a generated reverb) mixed in under it, so a card lands on a
    // table in a room instead of in a void.
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.ratio.value = 3;
    comp.connect(ctx.destination);
    master = ctx.createGain();
    master.gain.value = 0.62;
    master.connect(comp);
    const room = ctx.createConvolver();
    room.buffer = roomTail(ctx, 1.1);
    const wet = ctx.createGain();
    wet.gain.value = 0.16;
    master.connect(room).connect(wet).connect(comp);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

// A room's echo, made instead of recorded: two channels of noise dying away, darker as they fade.
function roomTail(ac, seconds) {
  const len = Math.floor(ac.sampleRate * seconds);
  const buf = ac.createBuffer(2, len, ac.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const k = i / len;
      last += (Math.random() * 2 - 1 - last) * (0.55 - 0.45 * k);   // a low-pass that closes as it fades
      d[i] = last * (1 - k) ** 2.6;
    }
  }
  return buf;
}

// Browsers (especially iOS Safari) only allow audio after a user gesture.
const unlock = () => {
  if (!audio()) return;
  for (const ev of ['pointerdown', 'touchend', 'keydown']) document.removeEventListener(ev, unlock);
};
for (const ev of ['pointerdown', 'touchend', 'keydown']) document.addEventListener(ev, unlock, { passive: true });

function tone(freq, { at = 0, dur = 0.12, type = 'sine', vol = 0.25, to = null, attack = 0.005 } = {}) {
  const ac = audio();
  if (!ac || muted) return;
  const t0 = ac.currentTime + at;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(vol, t0 + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise({ at = 0, dur = 0.08, vol = 0.15, freq = 2500, type = 'bandpass', q = 1 } = {}) {
  const ac = audio();
  if (!ac || muted) return;
  const t0 = ac.currentTime + at;
  const len = Math.floor(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  // sharp attack, fast fall: the sound of paper or a die on a table, not a hiss
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
  const src = ac.createBufferSource();
  src.buffer = buf;
  const filter = ac.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = freq;
  filter.Q.value = q;
  const gain = ac.createGain();
  gain.gain.value = vol;
  src.connect(filter).connect(gain).connect(master);
  src.start(t0);
}

const notes = (list, opts) => list.forEach(([f, at, dur]) => tone(f, { ...opts, at, dur }));

// A soft wooden mallet (marimba-like): a warm fundamental plus a quick bright overtone.
function mallet(freq, at = 0, vol = 0.2, dur = 0.35) {
  tone(freq, { at, dur, type: 'sine', vol, attack: 0.003 });
  tone(freq * 4, { at, dur: 0.06, type: 'sine', vol: vol * 0.25, attack: 0.002 });
}
const mallets = (list, vol) => list.forEach(([f, at, dur]) => mallet(f, at, vol, dur));

// Metal: a coin, a chip, a bell. The overtones of a struck metal bar are not whole multiples
// of the note, which is what makes it ring instead of beep.
function bell(freq, at = 0, vol = 0.12, dur = 0.5) {
  tone(freq, { at, dur, type: 'sine', vol, attack: 0.002 });
  tone(freq * 2.76, { at, dur: dur * 0.5, type: 'sine', vol: vol * 0.45, attack: 0.002 });
  tone(freq * 5.4, { at, dur: dur * 0.25, type: 'sine', vol: vol * 0.25, attack: 0.001 });
}

// a card hitting the table: a papery slap with a little body under it
const slap = (power = 1, at = 0) => {
  noise({ at, dur: 0.05 + 0.02 * power, vol: 0.22 * power, freq: 1400, type: 'lowpass' });
  tone(150, { at, dur: 0.07, vol: 0.08 * power, to: 80 });
};

export const sfx = {
  // ---------- cards ----------
  play: () => slap(1),
  draw: (i = 0) => noise({ at: i * 0.08, dur: 0.07, vol: 0.09, freq: 2200, q: 0.7 }),
  deal: (i = 0) => noise({ at: i * 0.05, dur: 0.03, vol: 0.07, freq: 3200 }),
  slam: (power = 1) => slap(Math.min(1.4, power)),
  boom: () => slap(1.5, 0.02),
  pick: () => noise({ dur: 0.015, vol: 0.08, freq: 3500, q: 1.5 }),
  shimmer: () => mallet(1568, 0, 0.05, 0.3),
  // cards riffling through the fingers
  swap: () => {
    for (let i = 0; i < 10; i++) noise({ at: i * 0.028, dur: 0.02, vol: 0.08 * (1 - i / 15), freq: 3000 + i * 150, q: 0.8 });
  },
  // a card turned over
  card: () => { noise({ dur: 0.08, vol: 0.12, freq: 3200 }); tone(700, { at: 0.04, dur: 0.12, vol: 0.08, to: 1100 }); },

  // ---------- turns ----------
  turn: () => mallets([[587, 0, 0.3], [880, 0.09, 0.45]], 0.16),
  skip: () => mallet(196, 0, 0.18, 0.25),
  reverse: () => mallets([[440, 0, 0.2], [330, 0.08, 0.2], [440, 0.16, 0.3]], 0.12),
  penalty: () => mallets([[330, 0, 0.25], [262, 0.1, 0.25], [196, 0.2, 0.4]], 0.15),
  wild: () => mallets([[523, 0, 0.2], [659, 0.06, 0.2], [784, 0.12, 0.35]], 0.12),
  uno: () => { slap(0.8); mallets([[784, 0.02, 0.18], [1047, 0.1, 0.4]], 0.2); },
  caught: () => { slap(1.2); mallets([[220, 0.05, 0.25], [165, 0.17, 0.45]], 0.18); },
  win: () => { mallets([[523, 0, 0.25], [659, 0.12, 0.25], [784, 0.24, 0.25], [1047, 0.36, 0.7]], 0.18); bell(2093, 0.36, 0.06, 1.2); },
  lose: () => mallets([[392, 0, 0.3], [349, 0.18, 0.3], [294, 0.36, 0.6]], 0.14),
  tick: () => noise({ dur: 0.012, vol: 0.06, freq: 4000, q: 2 }),

  // ---------- dice and boards ----------
  // dice rattling in a cup, then landing
  dice: () => {
    for (let i = 0; i < 6; i++) noise({ at: i * 0.07, dur: 0.05, vol: 0.16, freq: 1800 + Math.random() * 1600 });
    tone(180, { at: 0.46, dur: 0.08, type: 'triangle', vol: 0.18 });
    tone(150, { at: 0.53, dur: 0.08, type: 'triangle', vol: 0.15 });
  },
  step: last => tone(last ? 700 : 560 + Math.random() * 60, { dur: 0.05, type: 'triangle', vol: last ? 0.12 : 0.07 }),
  // a piece leaving its yard, landing hard after a capture, reaching home
  hop: () => tone(330, { dur: 0.06, type: 'triangle', vol: 0.05, to: 392 }),
  land: () => { noise({ dur: 0.05, vol: 0.14, freq: 900, type: 'lowpass' }); tone(140, { dur: 0.07, type: 'triangle', vol: 0.1, to: 90 }); },
  out: () => mallets([[392, 0, 0.16], [523, 0.07, 0.16], [659, 0.14, 0.3]], 0.13),
  capture: () => { tone(160, { dur: 0.25, type: 'sawtooth', vol: 0.14, to: 60 }); noise({ dur: 0.18, vol: 0.2, freq: 700 }); },
  home: () => { bell(784, 0, 0.1, 0.4); bell(988, 0.08, 0.1, 0.4); bell(1319, 0.16, 0.12, 0.8); },
  whoosh: () => { noise({ dur: 0.22, vol: 0.1, freq: 700 }); noise({ at: 0.06, dur: 0.2, vol: 0.07, freq: 1600 }); },

  // ---------- money ----------
  coin: () => { bell(1568, 0, 0.09, 0.35); bell(2093, 0.07, 0.08, 0.5); },
  // chips counted onto the table, and the till
  cash: () => { for (let i = 0; i < 4; i++) noise({ at: i * 0.045, dur: 0.025, vol: 0.12, freq: 3800 + i * 300, q: 3 }); bell(1319, 0.16, 0.08, 0.4); bell(1760, 0.22, 0.08, 0.6); },
  buy: () => notes([[523, 0, 0.1], [659, 0.08, 0.1], [784, 0.16, 0.22]], { type: 'triangle', vol: 0.16 }),
  build: () => { noise({ dur: 0.05, vol: 0.14, freq: 900, type: 'lowpass' }); tone(196, { dur: 0.08, type: 'triangle', vol: 0.12 }); noise({ at: 0.12, dur: 0.05, vol: 0.12, freq: 1100, type: 'lowpass' }); tone(262, { at: 0.12, dur: 0.1, type: 'triangle', vol: 0.12 }); },
  jail: () => { tone(110, { dur: 0.4, type: 'triangle', vol: 0.16, to: 70 }); noise({ at: 0.05, dur: 0.25, vol: 0.15, freq: 600 }); bell(440, 0.02, 0.07, 0.4); },
  gavel: () => { tone(160, { dur: 0.12, vol: 0.3, to: 70 }); noise({ dur: 0.06, vol: 0.2, freq: 1500 }); },

  // ---------- around the game ----------
  chat: () => mallet(1175, 0, 0.06, 0.12),
  // a button pressed: felt, not heard (the gold one gets a touch of metal)
  tap: () => noise({ dur: 0.018, vol: 0.05, freq: 2400, q: 1.2 }),
  tapGold: () => { noise({ dur: 0.018, vol: 0.05, freq: 2400, q: 1.2 }); bell(1760, 0.005, 0.025, 0.18); },
  error: () => tone(140, { dur: 0.1, vol: 0.12, to: 100 }),
};

export function isMuted() { return muted; }
export function setMuted(v) {
  muted = Boolean(v);
  try { localStorage.setItem('gn.muted', muted ? '1' : '0'); } catch { /* ignore */ }
}
