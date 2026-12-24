/**
 * Motion sound: the way the pen moves is the way the layer sounds.
 *
 *   where it is      left / right → stereo place, near / far → brightness and loudness
 *   how fast it goes speed → brightness (a filter opens) and loudness
 *   how it turns     sharp bends → vibrato; moving towards / away from you → Doppler pitch bend
 *   turning points   every top, bottom, left-most and right-most point → a bell ("spark")
 *
 * Everything is a pure function of the drawing position, so live play and the offline
 * render agree. Speeds are compared with the curve's own slow and fast parts, never with
 * a fixed number, so any formula uses the whole range.
 */
import { quantize, useCustomScale } from '../math/music.js';

/** `on: false` leaves a layer exactly as it was. Amounts are 0 … 1. */
export const MOTION_DEFAULTS = { on: false, bright: 0.7, loud: 0.35, pan: 0.8, bend: 0.4, vibrato: 0.4, sparks: 0.35, spark: 'bell', sparkOctave: 1, sparkGap: 0.9 };

const N = 1600;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const at01 = (sorted, q) => sorted[Math.floor(q * (sorted.length - 1))] ?? 0;
/** v on the way from the curve's slow parts (0) to its fast ones (1); 0.5 when it barely varies. */
const place = (v, [lo, hi]) => (hi - lo < 0.1 * Math.abs(hi) + 1e-9 ? 0.5 : clamp((v - lo) / (hi - lo), 0, 1));

/**
 * Walk the drawing once: its size, slow / fast speeds, sharpest turns and turning points.
 * @param {(u:number)=>{x:number,y:number,z:number}} pen the pen at 0 … 1 of the drawing
 * @param {number} secs how long the drawing takes
 * @param {{gap?:number, jumps?:boolean}} [o] gap: least seconds between sparks; jumps: a map (no path between points)
 */
export function motionProfile(pen, secs, { gap = 0.3, jumps = false } = {}) {
  const P = [];
  for (let i = 0; i <= N; i++) { const p = pen(i / N); P.push([p.x, p.y, p.z || 0]); }
  const ok = P.filter((p) => p.every(Number.isFinite));
  const box = [0, 1, 2].map((k) => {
    let lo = Infinity, hi = -Infinity;
    for (const p of ok) { lo = Math.min(lo, p[k]); hi = Math.max(hi, p[k]); }
    return ok.length ? { mid: (lo + hi) / 2, half: (hi - lo) / 2 } : { mid: 0, half: 0 };
  });
  const size = Math.max(box[0].half, box[1].half, box[2].half) || 1;
  const speeds = [], turns = [];
  for (let i = 1; i < N; i++) {
    const k = kinematics(P[i - 1], P[i], P[i + 1], 1 / N);
    if (k) { speeds.push(k.speed); turns.push(k.turn); }
  }
  speeds.sort((a, b) => a - b); turns.sort((a, b) => a - b);
  const prof = { box, size, secs: Math.max(secs, 0.1), speed: [at01(speeds, 0.08), at01(speeds, 0.92)], turn: [at01(turns, 0.3), at01(turns, 0.95)], sparks: [] };
  if (jumps) return prof;
  // turning points: x or y swings back by at least 6 % of the drawing (small wiggles do not count)
  const found = [];
  for (const k of [1, 0]) {
    const need = Math.max(0.06 * size, 1e-9);
    let dir = 0, best = P[0][k], bi = 0;
    for (let i = 1; i <= N; i++) {
      const v = P[i][k];
      if (!Number.isFinite(v)) continue;
      if (dir === 0) {
        if (Math.abs(v - P[0][k]) > need) { dir = Math.sign(v - P[0][k]); best = v; bi = i; }
      } else if ((v - best) * dir >= 0) { best = v; bi = i; }
      else if (Math.abs(v - best) > need) { found.push({ u: bi / N, axis: k }); dir = -dir; best = v; bi = i; }
    }
  }
  found.sort((a, b) => a.u - b.u);
  let last = -Infinity;
  for (const s of found) if ((s.u - last) * prof.secs >= gap) { prof.sparks.push(s); last = s.u; }
  return prof;
}

function kinematics(a, b, c, h) {
  if (![...a, ...b, ...c].every(Number.isFinite)) return null;
  const v = [0, 1, 2].map((k) => (c[k] - a[k]) / (2 * h));
  const speed = Math.hypot(...v);
  const p = [0, 1, 2].map((k) => b[k] - a[k]), q = [0, 1, 2].map((k) => c[k] - b[k]);
  const m = Math.hypot(...p) * Math.hypot(...q);
  const turn = m > 1e-18 ? Math.acos(clamp((p[0] * q[0] + p[1] * q[1] + p[2] * q[2]) / m, -1, 1)) / h : 0; // radians per drawing
  return { v, speed, turn };
}

/** The pen's motion at `u`: x, depth −1 … 1; speed, turn 0 … 1; toward −1 … 1 (coming closer is positive). */
export function motionAt(pen, u, prof) {
  const h = 1 / N;
  const c = clamp(u, h, 1 - h);
  const get = (s) => { const p = pen(s); return [p.x, p.y, p.z || 0]; };
  const here = get(c);
  const k = kinematics(get(c - h), here, get(c + h), h);
  const { box, size } = prof;
  const x = clamp((here[0] - box[0].mid) / size, -1, 1) || 0;
  const depth = clamp((here[2] - box[2].mid) / size, -1, 1) || 0;
  if (!k) return { x, depth, speed: 0.5, turn: 0, toward: 0 };
  // flat drawings have no depth: there the listener stands at the centre and the pen comes and goes
  const flat = box[2].half < 0.02 * size;
  const rx = here[0] - box[0].mid, ry = here[1] - box[1].mid, r = Math.hypot(rx, ry) || 1;
  const radial = flat ? -(k.v[0] * rx + k.v[1] * ry) / r : k.v[2];
  return { x, depth, speed: place(k.speed, prof.speed), turn: place(k.turn, prof.turn) * (prof.turn[1] > 1e-6 ? 1 : 0), toward: clamp(radial / (prof.speed[1] || 1), -1, 1) || 0 };
}

/**
 * Shape a voice frame (sonify.js) by the motion: gain, pan, `bend` (semitones), `cutoff` (Hz)
 * and `spark` (the bell to ring when its number goes up).
 */
export function applyMotion(f, layer, m, prof, u, time, audio, sparkMidi) {
  const s = { ...MOTION_DEFAULTS, ...layer.motion };
  f.gain *= 1 + s.loud * (0.9 * (m.speed - 0.5) + 0.5 * m.depth);
  f.pan = clamp(f.pan + s.pan * m.x, -1, 1);
  f.bend = s.bend * 0.6 * m.toward + s.vibrato * 0.45 * m.turn * Math.sin(2 * Math.PI * 5.3 * time);
  // 5 octaves of filter between slow-and-far and fast-and-near
  const open = clamp(0.5 + 0.55 * (m.speed - 0.5) + 0.25 * m.turn + 0.35 * m.depth, 0, 1);
  f.cutoff = s.bright > 0 ? 12000 * Math.pow(2, -5 * s.bright * (1 - open)) : 18000;
  f.reson = 1 + 5 * s.bright * m.turn;
  if (s.sparks > 0 && prof.sparks.length && f.gain > 0) {
    let n = 0;
    while (n < prof.sparks.length && prof.sparks[n].u <= u) n++;
    f.spark = { n, id: s.spark, vel: s.sparks * (0.45 + 0.4 * m.speed), pan: clamp(1.1 * m.x, -1, 1), midi: n ? sparkMidi(prof.sparks[n - 1].u) + 12 * s.sparkOctave : null };
  }
  return f;
}

/** A spark's note: the height of its turning point, in the scale. */
export function sparkNote(midi, audio) {
  if (audio.scale === 'custom') useCustomScale(audio.customScale);
  return audio.scale === 'continuous' ? midi : quantize(midi, audio.scale, audio.root || 0);
}
