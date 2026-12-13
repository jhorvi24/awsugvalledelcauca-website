#!/usr/bin/env node
/* ============================================================
   music.mjs — banda sonora chiptune original del video.
   Sintetiza en Node (sin dependencias) un WAV estéreo de 44.1 kHz
   al estilo de las consolas arcade: pulsos, triangular y ruido.
   Composición propia en La menor a 160 BPM, sincronizada con
   timeline.mjs (escenas y efectos de sonido).

   Uso: node promo/music.mjs   → promo/out/music.wav
   ============================================================ */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AT, BAR, BAR_AT, BEAT, DURATION, SFX, TOTAL_BARS } from './timeline.mjs';

const SR = 44100;
const N = Math.ceil(DURATION * SR);
const L = new Float32Array(N);
const R = new Float32Array(N);
const EIGHTH = BEAT / 2;
const SIXTEENTH = BEAT / 4;

/* ---------- utilidades ---------- */
const NOTE = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
const midi = (name) => {
  const m = /^([A-G]#?)(-?\d)$/.exec(name);
  if (!m) throw new Error(`Nota inválida: ${name}`);
  return NOTE[m[1]] + (Number(m[2]) + 1) * 12;
};
const hz = (m) => 440 * 2 ** ((m - 69) / 12);

// Ruido determinista (LFSR de 15 bits, como el canal de ruido clásico)
let lfsr = 0x7fff;
const noiseBit = () => {
  const bit = (lfsr ^ (lfsr >> 1)) & 1;
  lfsr = (lfsr >> 1) | (bit << 14);
  return lfsr & 1 ? 1 : -1;
};

function write(i, v, pan) {
  if (i < 0 || i >= N) return;
  const a = ((pan + 1) * Math.PI) / 4;
  L[i] += v * Math.cos(a);
  R[i] += v * Math.sin(a);
}

/** Tono con envolvente ADSR. wave: square | tri | saw | sine */
function tone({ at, dur, f, wave = 'square', duty = 0.5, vol = 0.2, pan = 0, a = 0.004, d = 0.07, s = 0.65, r = 0.04, to, vib = 0 }) {
  const start = Math.round(at * SR);
  const len = Math.round((dur + r) * SR);
  let ph = 0;
  for (let i = 0; i < len; i++) {
    const tt = i / SR;
    let fr = to ? f * (to / f) ** Math.min(1, tt / dur) : f;
    if (vib && tt > 0.1) fr *= 1 + vib * Math.sin(2 * Math.PI * 5.8 * tt);
    ph = (ph + fr / SR) % 1;
    let x;
    if (wave === 'square') x = ph < duty ? 1 : -1;
    else if (wave === 'tri') x = 4 * Math.abs(ph - 0.5) - 1;
    else if (wave === 'saw') x = 2 * ph - 1;
    else x = Math.sin(2 * Math.PI * ph);
    let env = tt < a ? tt / a : tt < a + d ? 1 - ((1 - s) * (tt - a)) / d : s;
    if (tt > dur) env *= Math.max(0, 1 - (tt - dur) / r);
    write(start + i, x * env * vol, pan);
  }
}

/** Ruido con caída exponencial; hp suaviza a "hi-hat" */
function noise({ at, dur, vol = 0.2, decay = 30, pan = 0, hp = false, period = 1 }) {
  const start = Math.round(at * SR);
  const len = Math.round(dur * SR);
  let prev = 0;
  let held = 0;
  for (let i = 0; i < len; i++) {
    if (i % period === 0) held = noiseBit();
    let x = held;
    if (hp) {
      const y = x - prev;
      prev = x;
      x = y * 0.5;
    }
    write(start + i, x * vol * Math.exp((-decay * i) / SR), pan);
  }
}

const kick = (at, vol = 0.55) => {
  tone({ at, dur: 0.16, f: 150, to: 42, wave: 'sine', vol, a: 0.001, d: 0.15, s: 0.0, r: 0.03 });
  noise({ at, dur: 0.012, vol: vol * 0.35, decay: 200 });
};
const snare = (at, vol = 0.26) => {
  noise({ at, dur: 0.18, vol, decay: 22, period: 2 });
  tone({ at, dur: 0.06, f: 190, to: 140, wave: 'tri', vol: vol * 0.7, a: 0.001, d: 0.05, s: 0, r: 0.02 });
};
const hat = (at, vol = 0.07, open = false) => noise({ at, dur: open ? 0.16 : 0.04, vol, decay: open ? 18 : 90, hp: true, pan: 0.25 });
const crash = (at, vol = 0.16) => noise({ at, dur: 1.4, vol, decay: 3.2, hp: true, period: 1 });

/* ---------- armonía ---------- */
const CH = {
  Am: ['A', 'C', 'E'],
  F: ['F', 'A', 'C'],
  C: ['C', 'E', 'G'],
  G: ['G', 'B', 'D'],
  Em: ['E', 'G', 'B'],
  A: ['A', 'C#', 'E'],
};
const CYCLE = ['Am', 'F', 'C', 'G'];
const BRIDGE = ['F', 'G', 'Em', 'Am'];
const sceneOf = (bar) => {
  const ids = Object.keys(BAR_AT);
  let cur = ids[0];
  for (const id of ids) if (bar >= BAR_AT[id]) cur = id;
  return cur;
};
const chordOf = (bar) => {
  const sc = sceneOf(bar);
  if (sc === 'roadmap') return BRIDGE[(bar - BAR_AT.roadmap) % 4];
  if (sc === 'outro') return ['F', 'G', 'A', 'A'][bar - BAR_AT.outro];
  return CYCLE[bar % 4];
};
// Nota de un acorde en una octava (las notas por debajo de la raíz suben)
const chordNotes = (name, oct) => {
  const notes = CH[name];
  const root = midi(`${notes[0]}${oct}`);
  return notes.map((n) => {
    let m = midi(`${n}${oct}`);
    if (m < root) m += 12;
    return m;
  });
};

/* ---------- melodías (duraciones en corcheas; 8 por compás) ---------- */
const P1 = ['E5:2 A5:1 G5:1 E5:2 D5:1 E5:1', 'C5:2 F5:1 E5:1 C5:2 A4:2', 'G4:1 C5:1 E5:1 G5:2 E5:1 G5:1 C6:1', 'B5:3 A5:1 G5:2 D5:2'];
const P2 = ['E5:2 A5:1 G5:1 E5:2 D5:1 E5:1', 'F5:2 A5:1 G5:1 F5:2 C5:2', 'E5:1 G5:1 C6:2 B5:1 G5:1 E5:2', 'D5:2 G5:2 B5:4'];
const BR1 = ['A5:3 G5:1 F5:2 C5:2', 'B5:3 A5:1 G5:2 D5:2', 'G5:2 E5:1 G5:1 B5:2 E6:2', 'C6:3 B5:1 A5:4'];
const BR2 = ['A5:3 G5:1 F5:2 C6:2', 'D6:3 C6:1 B5:2 G5:2', 'B5:2 G5:1 B5:1 E6:2 G6:2', 'E6:2 C6:2 A5:4'];
const OUT = ['C6:2 A5:2 F5:2 A5:2', 'D6:2 B5:2 G5:2 B5:2', 'E6:8', 'R:8'];

function phraseFor(bar) {
  const sc = sceneOf(bar);
  if (sc === 'intro') return null;
  if (sc === 'roadmap') {
    const k = bar - BAR_AT.roadmap;
    return (k < 4 ? BR1 : BR2)[k % 4];
  }
  if (sc === 'outro') return OUT[bar - BAR_AT.outro];
  const block = Math.floor((bar - 4) / 4);
  return (block % 2 ? P2 : P1)[bar % 4];
}

function playPhrase(bar, line, opts) {
  let at = bar * BAR;
  for (const tok of line.split(' ')) {
    const [n, l] = tok.split(':');
    const dur = Number(l) * EIGHTH;
    if (n !== 'R') tone({ at, dur: dur * 0.92, f: hz(midi(n) + (opts.shift ?? 0)), ...opts });
    at += dur;
  }
}

/* ---------- arreglo compás a compás ---------- */
for (let bar = 0; bar < TOTAL_BARS; bar++) {
  const sc = sceneOf(bar);
  const t0 = bar * BAR;
  const ch = chordOf(bar);
  const isLastOfScene = Object.values(BAR_AT).includes(bar + 1);
  const intensity = { intro: 0.6, title: 1, passport: 1, tour: 1, retos: 1.15, roadmap: 1, eventos: 0.9, comunidad: 1.1, outro: 1.15 }[sc];

  // Arpegio en semicorcheas (pulso estrecho), entra suave en la intro
  if (!(sc === 'outro' && bar === TOTAL_BARS - 1)) {
    const arp = chordNotes(ch, 4);
    const seq = [arp[0], arp[1], arp[2], arp[0] + 12, arp[2], arp[1], arp[0] + 12, arp[2]];
    const fade = sc === 'intro' ? Math.min(1, (bar + 0.5) / 3) : 1;
    for (let k = 0; k < 16; k++) {
      tone({ at: t0 + k * SIXTEENTH, dur: SIXTEENTH * 0.8, f: hz(seq[k % 8]), duty: 0.125, vol: 0.045 * fade, pan: -0.45, d: 0.04, s: 0.5 });
    }
  }

  // Bajo triangular en corcheas con octava alternada
  if (bar >= 2) {
    const root = chordNotes(ch, 2)[0];
    const half = sc === 'eventos';
    for (let k = 0; k < 8; k++) {
      const m = k % 2 ? root + 12 : root;
      tone({ at: t0 + k * EIGHTH, dur: EIGHTH * (half ? 0.95 : 0.7), f: hz(m), wave: 'tri', vol: 0.3, d: 0.05, s: 0.8 });
    }
  }

  // Melodía principal (pulso 25 % con vibrato) + armonía a la octava baja en escenas intensas
  const line = phraseFor(bar);
  if (line) {
    playPhrase(bar, line, { duty: 0.25, vol: 0.115 * intensity, pan: 0.12, vib: 0.006, d: 0.09, s: 0.7 });
    if (['retos', 'comunidad', 'outro'].includes(sc)) playPhrase(bar, line, { duty: 0.5, vol: 0.045, pan: 0.5, shift: -12, d: 0.06, s: 0.6 });
  }

  // Batería
  if (sc === 'intro') {
    if (bar === 3) for (let k = 8; k < 16; k++) snare(t0 + k * SIXTEENTH, 0.08 + (k - 8) * 0.025);
    continue;
  }
  if (sc === 'outro' && bar === TOTAL_BARS - 1) {
    kick(t0, 0.6);
    crash(t0, 0.2);
    continue;
  }
  if (sc === 'outro' && bar === TOTAL_BARS - 2) {
    for (let b = 0; b < 4; b++) {
      kick(t0 + b * BEAT);
      snare(t0 + b * BEAT, 0.22);
    }
    continue;
  }
  if (Object.values(BAR_AT).includes(bar)) crash(t0);
  for (let b = 0; b < 4; b++) {
    const bt = t0 + b * BEAT;
    if (sc === 'eventos') {
      if (b === 0) kick(bt);
      if (b === 2) snare(bt);
    } else if (sc === 'retos' || sc === 'outro') {
      kick(bt);
      if (b % 2) snare(bt);
    } else {
      if (b === 0 || b === 2) kick(bt);
      if (b === 1 || b === 3) snare(bt);
      if (b === 2) kick(bt + EIGHTH * 1);
    }
  }
  const hatsPer = sc === 'retos' || sc === 'comunidad' ? 16 : 8;
  for (let k = 0; k < hatsPer; k++) hat(t0 + (k * BAR) / hatsPer, k % 2 ? 0.045 : 0.07, k === hatsPer - 1);
  // Redoble antes de cada escena nueva
  if (isLastOfScene) for (let k = 12; k < 16; k++) snare(t0 + k * SIXTEENTH, 0.14 + (k - 12) * 0.04);
}

// Acorde final de La mayor sostenido en la cola
{
  const at = (TOTAL_BARS - 1) * BAR;
  for (const m of chordNotes('A', 4)) tone({ at, dur: BAR + 1.6, f: hz(m), duty: 0.25, vol: 0.07, a: 0.01, d: 0.4, s: 0.55, r: 0.8, vib: 0.008 });
  tone({ at, dur: BAR + 1.6, f: hz(midi('A2')), wave: 'tri', vol: 0.3, d: 0.3, s: 0.7, r: 0.8 });
  const up = [...chordNotes('A', 5), ...chordNotes('A', 6)];
  up.forEach((m, i) => tone({ at: at + i * SIXTEENTH, dur: SIXTEENTH * 0.9, f: hz(m), duty: 0.125, vol: 0.05, pan: -0.3 }));
}

/* ---------- efectos de sonido ---------- */
const FX = {
  coin: (at) => {
    tone({ at, dur: 0.07, f: hz(midi('B5')), duty: 0.5, vol: 0.14 });
    tone({ at: at + 0.07, dur: 0.38, f: hz(midi('E6')), duty: 0.5, vol: 0.14, d: 0.3, s: 0.3, r: 0.1 });
  },
  power: (at) => tone({ at, dur: 0.55, f: 180, to: 1600, wave: 'saw', vol: 0.06, d: 0.5, s: 0.4, r: 0.1 }),
  hit: (at) => noise({ at, dur: 0.12, vol: 0.12, decay: 35, period: 3 }),
  xp: (at) => tone({ at, dur: 0.12, f: 900, to: 1800, wave: 'tri', vol: 0.12, d: 0.1, s: 0.4 }),
  blip: (at) => tone({ at, dur: 0.04, f: 1320, duty: 0.25, vol: 0.06, d: 0.03, s: 0.3 }),
  select: (at) => tone({ at, dur: 0.07, f: 700, to: 1400, duty: 0.25, vol: 0.08 }),
  click: (at) => noise({ at, dur: 0.025, vol: 0.18, decay: 160 }),
  stage: (at) => {
    tone({ at, dur: 0.5, f: 220, to: 880, duty: 0.5, vol: 0.06, d: 0.4, s: 0.3 });
    noise({ at, dur: 0.5, vol: 0.06, decay: 8, hp: true });
  },
  whoosh: (at) => noise({ at, dur: 0.5, vol: 0.09, decay: 7, hp: true, period: 2 }),
  ping: (at) => tone({ at, dur: 0.18, f: 1760, wave: 'sine', vol: 0.07, d: 0.15, s: 0.1, r: 0.1 }),
  correct: (at) => ['C6', 'E6', 'G6', 'C7'].forEach((n, i) => tone({ at: at + i * 0.05, dur: 0.07, f: hz(midi(n)), duty: 0.25, vol: 0.09 })),
  'correct-short': (at) => ['E6', 'B6'].forEach((n, i) => tone({ at: at + i * 0.045, dur: 0.05, f: hz(midi(n)), duty: 0.25, vol: 0.07 })),
  levelup: (at) =>
    ['C5', 'E5', 'G5', 'C6', 'E6', 'G6', 'C7'].forEach((n, i) => tone({ at: at + i * 0.055, dur: 0.09, f: hz(midi(n)), duty: 0.25, vol: 0.085, pan: 0.3 })),
};
for (const s of SFX) FX[s.type]?.(s.at);

/* ---------- master: suavizado, saturación suave y normalización ---------- */
let lpL = 0;
let lpR = 0;
let peak = 0;
for (let i = 0; i < N; i++) {
  lpL += 0.55 * (L[i] - lpL);
  lpR += 0.55 * (R[i] - lpR);
  L[i] = Math.tanh(lpL * 1.15);
  R[i] = Math.tanh(lpR * 1.15);
  peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
}
const gain = 0.9 / peak;
const fadeOut = Math.round(1.2 * SR);
const pcm = Buffer.alloc(N * 4);
for (let i = 0; i < N; i++) {
  const f = i > N - fadeOut ? (N - i) / fadeOut : 1;
  pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i] * gain * f)) * 32767), i * 4);
  pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[i] * gain * f)) * 32767), i * 4 + 2);
}
const head = Buffer.alloc(44);
head.write('RIFF', 0);
head.writeUInt32LE(36 + pcm.length, 4);
head.write('WAVEfmt ', 8);
head.writeUInt32LE(16, 16);
head.writeUInt16LE(1, 20);
head.writeUInt16LE(2, 22);
head.writeUInt32LE(SR, 24);
head.writeUInt32LE(SR * 4, 28);
head.writeUInt16LE(4, 32);
head.writeUInt16LE(16, 34);
head.write('data', 36);
head.writeUInt32LE(pcm.length, 40);

const out = join(dirname(fileURLToPath(import.meta.url)), 'out');
mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'music.wav'), Buffer.concat([head, pcm]));
console.log(`OK promo/out/music.wav · ${DURATION.toFixed(1)} s · ${(pcm.length / 1048576).toFixed(1)} MB · escenas: ${Object.keys(AT).join(' → ')}`);
