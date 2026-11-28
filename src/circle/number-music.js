/**
 * Number and rhythm scenes for question-led Shorts ("What does ___ sound like?", "Guess the shape",
 * "Why music works"):
 *
 *   numseq       an integer sequence, one note per term, drawn the way it is usually pictured:
 *                  collatz   the 3n + 1 path of a start number, as a line of log(value) over the steps
 *                  recaman   Recamán's sequence as half-circle arcs on a number line
 *                  fibmod    Fibonacci numbers mod m jumping round the corners of an m-gon (the
 *                            remainders repeat: the Pisano period)
 *                  digits    the digits of several numbers (π, √2, 1/7, e, φ) played one after
 *                            another as melodies; the names stay hidden until the reveal
 *   rhythmwheel  rhythm on a circle:
 *                  euclid    Euclidean rhythms E(k, n): k hits spread as evenly as possible over
 *                            n steps (3 in 8 = the tresillo, 5 in 8 = the cinquillo), one after another
 *                  clocks    two hands lapping a : b times per cycle, a note at the top for each,
 *                            a flash where they line up
 *
 * Same contract as scenes.js (init / step / draw / stats / formula); deterministic, no DOM.
 * The numbers on screen are counters (n, step, value), not explanations: the "why" of each video
 * belongs in the preset's About box and the YouTube description.
 */
import { hexA } from './palettes.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const SANS = 'ui-sans-serif, system-ui, sans-serif';
const MONO = 'ui-monospace, "JetBrains Mono", monospace';

function label(D, s, x, y, { size = 15, color = '#ffffff', align = 'center', weight = 600, alpha = 0.92, font = SANS } = {}) {
  const { g, k } = D;
  g.save(); g.globalAlpha = alpha; g.fillStyle = color;
  g.font = `${weight} ${size * k}px ${font}`; g.textAlign = align; g.textBaseline = 'middle';
  g.fillText(s, x, y); g.restore();
}

/** Steps (notes) of a beat-synced scene that have happened by scene time `st`. */
const stepsAt = (S, perBeat) => Math.floor((Math.max(0, S.st) * (S.bpm || 120) * perBeat) / 60);

/* ================================================================ numseq */

/** Digits after the point (and the one before it) of the numbers the digits mode can play. */
export const DIGITS = {
  pi: { name: 'π', digits: '31415926535897932384626433832795028841971693993751' },
  sqrt2: { name: '√2', digits: '14142135623730950488016887242096980785696718753769' },
  '1/7': { name: '1/7', digits: '01428571428571428571428571428571428571428571428571' },
  e: { name: 'e', digits: '27182818284590452353602874713526624977572470936999' },
  phi: { name: 'φ', digits: '16180339887498948482045868343656381177203091798057' },
};

/** The 3n + 1 path of n down to 1 (inclusive). */
export function collatz(n) {
  const out = [Math.max(1, Math.round(n))];
  while (out[out.length - 1] !== 1 && out.length < 2000) { const v = out[out.length - 1]; out.push(v % 2 ? 3 * v + 1 : v / 2); }
  return out;
}
/** The first `count` terms of Recamán's sequence. */
export function recaman(count) {
  const out = [0], seen = new Set([0]);
  for (let n = 1; n < count; n++) { const a = out[n - 1], b = a - n; const v = b > 0 && !seen.has(b) ? b : a + n; out.push(v); seen.add(v); }
  return out;
}
/** Fibonacci numbers mod m (starting 0, 1), `count` of them, and the Pisano period. */
export function fibMod(m, count) {
  const out = [0, 1];
  while (out.length < count) out.push((out[out.length - 1] + out[out.length - 2]) % m);
  let period = 0;
  for (let i = 1, a = 1, b = 1; i < 6 * m * m + 10; i++) { if (a === 0 && b === 1) { period = i; break; } [a, b] = [b, (a + b) % m]; }
  return { seq: out.slice(0, count), period };
}

const numseq = {
  label: 'Number sequences you can hear (Collatz, Recamán, Fibonacci mod m, digits)', group: 'Numbers',
  defaults: { mode: 'collatz', start: 27, terms: 66, mod: 5, consts: 'pi sqrt2 1/7', per: 16, reveal: true, nps: 4, color: '#5ee0ff', color2: '#ff7ad9' },
  controls: [
    ['mode', 'Sequence', 's', { collatz: 'Collatz: halve if even, 3n + 1 if odd', recaman: 'Recamán: back if you can, else forward', fibmod: 'Fibonacci numbers mod m on an m-gon', digits: 'Digits of numbers, one melody each' }],
    ['start', 'Collatz: start number', 'r', 2, 200, 1],
    ['terms', 'Recamán / Fibonacci: terms', 'r', 10, 200, 1],
    ['mod', 'Fibonacci: mod m (corners)', 'r', 2, 12, 1],
    ['consts', `Digits: numbers, in order (${Object.keys(DIGITS).join(', ')})`, 'x', 'pi sqrt2 1/7'],
    ['per', 'Digits: notes per number', 'r', 6, 40, 1],
    ['reveal', 'Digits: hide the names until all have played', 't'],
    ['nps', 'Notes per beat', 'r', 1, 8, 1],
    ['color', 'Colour', 'c'], ['color2', 'Second colour', 'c'],
  ],
  init(S, P) {
    const mode = P.mode;
    let seq = [], extra = {};
    if (mode === 'collatz') { seq = collatz(P.start); extra.max = Math.max(...seq); }
    else if (mode === 'recaman') { seq = recaman(Math.round(P.terms)); extra.max = Math.max(...seq); }
    else if (mode === 'fibmod') { const f = fibMod(Math.round(P.mod), Math.round(P.terms)); seq = f.seq; extra.period = f.period; }
    else {
      const names = String(P.consts).split(/\s+/).filter((c) => DIGITS[c]);
      extra.names = names.length ? names : ['pi'];
      const per = Math.round(P.per);
      for (const c of extra.names) for (let i = 0; i < per; i++) seq.push(+DIGITS[c].digits[i]);
      extra.per = per;
    }
    S.sc = { tick: -1, seq, ...extra };
  },
  /** How many terms have sounded. */
  shown(S, P) { return Math.min(S.sc.seq.length, stepsAt(S, P.nps) + 1); },
  step(S, P, dt, emit) {
    const q = stepsAt(S, P.nps);
    if (q === S.sc.tick) return;
    S.sc.tick = q;
    const { seq } = S.sc;
    if (q >= seq.length) return; // the sequence is over: silence (Collatz stays at 1)
    const v = seq[q];
    let pitch;
    if (P.mode === 'collatz') pitch = Math.log(v) / Math.log(S.sc.max || 2);
    else if (P.mode === 'recaman') pitch = v / (S.sc.max || 1);
    else if (P.mode === 'fibmod') pitch = (v + 0.5) / Math.round(P.mod) * 0.92;
    else pitch = v / 9;
    emit({ type: 'hit', ball: q % 8, x: 0, y: 0, angle: 0, pitch: clamp(pitch, 0, 1), vel: P.mode === 'fibmod' && S.sc.period && q % S.sc.period === 0 && q ? 1 : 0.85 });
  },
  draw(S, P, D) {
    const { hw, hh } = S.W, n = this.shown(S, P);
    if (P.mode === 'collatz') this.drawCollatz(S, P, D, hw, hh, n);
    else if (P.mode === 'recaman') this.drawRecaman(S, P, D, hw, hh, n);
    else if (P.mode === 'fibmod') this.drawFib(S, P, D, hw, hh, n);
    else this.drawDigits(S, P, D, hw, hh, n);
  },
  drawCollatz(S, P, D, hw, hh, n) {
    const { g, k } = D, { seq, max } = S.sc;
    const x0 = -hw * 0.86, x1 = hw * 0.9, y0 = -hh * 0.55, y1 = hh * 0.55;
    const X = (i) => D.X(x0 + ((x1 - x0) * i) / Math.max(1, seq.length - 1)), Y = (v) => D.Y(y0 + ((y1 - y0) * Math.log(v)) / Math.log(max));
    g.strokeStyle = 'rgba(255,255,255,0.25)'; g.lineWidth = 1 * k;
    g.beginPath(); g.moveTo(D.X(x0), D.Y(y1)); g.lineTo(D.X(x0), D.Y(y0)); g.lineTo(D.X(x1), D.Y(y0)); g.stroke();
    // the path so far, with a glow
    g.lineJoin = 'round'; g.lineCap = 'round';
    for (const [w, a] of [[7, 0.18], [2.6, 1]]) {
      g.strokeStyle = hexA(P.color, a); g.lineWidth = w * k; g.beginPath();
      for (let i = 0; i < n; i++) { const px = X(i), py = Y(seq[i]); i ? g.lineTo(px, py) : g.moveTo(px, py); }
      g.stroke();
    }
    for (let i = 0; i < n; i++) { g.fillStyle = seq[i] % 2 ? P.color2 : P.color; g.beginPath(); g.arc(X(i), Y(seq[i]), 2.4 * k, 0, TAU); g.fill(); }
    const i = n - 1, v = seq[i];
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(X(i), Y(v), 6 * k, 0, TAU); g.fill();
    const peak = seq.indexOf(max);
    if (i >= peak) label(D, max.toLocaleString('en'), X(peak), Y(max) - 16 * k, { size: 15, color: P.color2 });
    label(D, v.toLocaleString('en'), D.X(0), D.Y(hh * 0.72), { size: 46, weight: 700, font: MONO });
    label(D, `step ${i} / ${seq.length - 1}`, D.X(0), D.Y(hh * 0.62), { size: 16, alpha: 0.7, font: MONO });
  },
  drawRecaman(S, P, D, hw, hh, n) {
    const { g, k } = D, { seq } = S.sc;
    const top = Math.max(4, ...seq.slice(0, n)), lo = -hw * 0.9, span = hw * 1.8;
    const X = (v) => D.X(lo + (span * v) / top), scale = (span / top) * D.R;
    const yAxis = D.Y(0);
    g.strokeStyle = 'rgba(255,255,255,0.25)'; g.lineWidth = 1 * k;
    g.beginPath(); g.moveTo(X(0), yAxis); g.lineTo(X(top), yAxis); g.stroke();
    g.lineCap = 'round';
    for (let i = 1; i < n; i++) {
      const a = seq[i - 1], b = seq[i], cx = X((a + b) / 2), r = (Math.abs(b - a) / 2) * scale;
      const up = i % 2 === 1, age = (n - 1 - i) / Math.max(1, n);
      g.strokeStyle = hexA(i % 2 ? P.color : P.color2, 0.35 + 0.65 * (1 - age)); g.lineWidth = (i === n - 1 ? 3 : 1.8) * k;
      g.beginPath(); g.arc(cx, yAxis, r, up ? Math.PI : 0, up ? TAU : Math.PI, false); g.stroke();
    }
    const v = seq[n - 1];
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(X(v), yAxis, 5.5 * k, 0, TAU); g.fill();
    label(D, String(v), D.X(0), D.Y(hh * 0.72), { size: 46, weight: 700, font: MONO });
    label(D, `n = ${n - 1}`, D.X(0), D.Y(hh * 0.62), { size: 16, alpha: 0.7, font: MONO });
  },
  drawFib(S, P, D, hw, hh, n) {
    const { g, k } = D, { seq, period } = S.sc, m = Math.round(P.mod);
    const R = Math.min(hw, hh) * 0.62, cy = hh * 0.08;
    const pt = (r) => [D.X(R * Math.cos(Math.PI / 2 - (TAU * r) / m)), D.Y(cy + R * Math.sin(Math.PI / 2 - (TAU * r) / m))];
    // the corners, numbered
    g.strokeStyle = 'rgba(255,255,255,0.22)'; g.lineWidth = 1.2 * k; g.beginPath();
    for (let r = 0; r <= m; r++) { const [x, y] = pt(r % m); r ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.stroke();
    // the jumps, older ones fainter
    g.lineCap = 'round';
    const from = Math.max(1, n - (period || 20) * 2);
    for (let i = from; i < n; i++) {
      const [ax, ay] = pt(seq[i - 1]), [bx, by] = pt(seq[i]), age = (n - 1 - i) / ((period || 20) * 2);
      g.strokeStyle = hexA(Math.floor(i / (period || 1e9)) % 2 ? P.color2 : P.color, 0.15 + 0.85 * (1 - age)); g.lineWidth = (i === n - 1 ? 3.2 : 2) * k;
      g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
    }
    for (let r = 0; r < m; r++) {
      const [x, y] = pt(r), on = seq[n - 1] === r;
      g.fillStyle = on ? '#ffffff' : hexA(P.color, 0.55); g.beginPath(); g.arc(x, y, (on ? 11 : 7) * k, 0, TAU); g.fill();
      const [lx, ly] = [D.X(1.2 * R * Math.cos(Math.PI / 2 - (TAU * r) / m)), D.Y(cy + 1.2 * R * Math.sin(Math.PI / 2 - (TAU * r) / m))];
      label(D, String(r), lx, ly, { size: 18, font: MONO, alpha: 0.85 });
    }
    // the remainders so far, one row per period
    const per = period || 20, row = Math.floor((n - 1) / per), rows = Math.min(3, row + 1);
    for (let j = 0; j < rows; j++) {
      const r0 = row - rows + 1 + j, text = seq.slice(r0 * per, Math.min(n, (r0 + 1) * per)).join(' ');
      label(D, text, D.X(-hw * 0.9), D.Y(-hh * 0.62 - j * hh * 0.09), { size: 15, font: MONO, align: 'left', alpha: j === rows - 1 ? 0.95 : 0.5, color: r0 % 2 ? P.color2 : P.color });
    }
    label(D, `F(n) mod ${m}   ·   n = ${n - 1}`, D.X(0), D.Y(hh * 0.8), { size: 18, font: MONO, alpha: 0.8 });
  },
  drawDigits(S, P, D, hw, hh, n) {
    const { g, k } = D, { seq, names, per } = S.sc;
    const done = n >= seq.length && (S.st * (S.bpm || 120) * P.nps) / 60 >= seq.length + 2, show = !P.reveal || done;
    const rowH = (hh * 1.5) / names.length, x0 = -hw * 0.82, x1 = hw * 0.9;
    names.forEach((c, j) => {
      const cy = hh * 0.62 - rowH * j - rowH / 2, played = clamp(n - j * per, 0, per);
      const X = (i) => D.X(x0 + ((x1 - x0) * i) / Math.max(1, per - 1)), Y = (d) => D.Y(cy + ((d - 4.5) / 9) * rowH * 0.7);
      const col = [P.color, P.color2, '#ffd166', '#8cff5a', '#c58cff'][j % 5];
      g.strokeStyle = 'rgba(255,255,255,0.12)'; g.lineWidth = 1 * k;
      g.beginPath(); g.moveTo(X(0), Y(4.5)); g.lineTo(X(per - 1), Y(4.5)); g.stroke();
      if (played) {
        g.strokeStyle = col; g.lineWidth = 2.4 * k; g.lineJoin = 'round'; g.beginPath();
        for (let i = 0; i < played; i++) { const d = seq[j * per + i]; i ? g.lineTo(X(i), Y(d)) : g.moveTo(X(i), Y(d)); }
        g.stroke();
        for (let i = 0; i < played; i++) { g.fillStyle = col; g.beginPath(); g.arc(X(i), Y(seq[j * per + i]), 3.2 * k, 0, TAU); g.fill(); }
      }
      label(D, show ? DIGITS[c].name : String(j + 1), D.X(-hw * 0.93), D.Y(cy), { size: 24, weight: 700, color: col });
      if (show) label(D, DIGITS[c].digits.slice(0, per).replace(/^(\d)/, '$1.'), D.X(x0), D.Y(cy - rowH * 0.42), { size: 14, font: MONO, align: 'left', alpha: 0.8, color: col });
    });
  },
  stats(S, P) {
    const n = this.shown(S, P), v = S.sc.seq[n - 1];
    if (P.mode === 'collatz') return `${P.start} → ${v} · step ${n - 1}`;
    if (P.mode === 'recaman') return `a(${n - 1}) = ${v}`;
    if (P.mode === 'fibmod') return `period ${S.sc.period}`;
    return `${n} digits`;
  },
  formula: (P) => ({ collatz: 'n → n/2 if even, 3n + 1 if odd', recaman: 'a(n) = a(n−1) − n, else a(n−1) + n', fibmod: `F(n) = F(n−1) + F(n−2)  mod ${P.mod}`, digits: 'one note per digit' }[P.mode] || ''),
};

/* =========================================================== rhythmwheel */

/** E(k, n): k hits as evenly as possible over n steps, starting on a hit ("x..x..x."). */
export function euclid(hits, steps) {
  const n = Math.max(1, Math.round(steps)), kk = clamp(Math.round(hits), 0, n);
  return Array.from({ length: n }, (_, i) => ((i * kk) % n) < kk);
}
const parseRhythms = (s) => String(s).split(/\s+/).map((t) => t.split('/').map(Number)).filter(([a, b]) => b >= 1 && a >= 0).map(([a, b]) => [Math.round(a), Math.round(b)]);

const rhythmwheel = {
  label: 'Rhythm wheels: Euclidean rhythms, two clocks a : b', group: 'Patterns & rhythm',
  defaults: { mode: 'euclid', rhythms: '3/8 5/8', loops: 4, spb: 2, a: 3, b: 2, cycle: 2, color: '#ffd166', color2: '#5ee0ff' },
  controls: [
    ['mode', 'Show', 's', { euclid: 'Euclidean rhythms E(k, n), one after another', clocks: 'Two clocks: a against b' }],
    ['rhythms', 'Euclid: rhythms as hits/steps, in order', 'x', '3/8 5/8'],
    ['loops', 'Euclid: times round for each rhythm', 'r', 1, 16, 1],
    ['spb', 'Euclid: steps per beat', 'r', 1, 4, 1],
    ['a', 'Clocks: laps of the outer hand per cycle', 'r', 1, 9, 1], ['b', 'Clocks: laps of the inner hand per cycle', 'r', 1, 9, 1],
    ['cycle', 'Clocks: beats per cycle', 'r', 1, 8, 0.5],
    ['color', 'Colour', 'c'], ['color2', 'Second colour', 'c'],
  ],
  init(S, P) { S.sc = { tick: -1, rhythms: parseRhythms(P.rhythms).length ? parseRhythms(P.rhythms) : [[3, 8]], flash: -9, hits: [-9, -9] }; },
  /** Which rhythm and step a moment is at (euclid). */
  where(S, P) {
    const q = stepsAt(S, P.spb), list = S.sc.rhythms, loops = Math.max(1, Math.round(P.loops));
    let start = 0;
    for (let j = 0; j < list.length; j++) {
      const len = list[j][1] * loops;
      if (q < start + len || j === list.length - 1) { const local = Math.max(0, q - start); return { j, q, step: local % list[j][1], lap: Math.floor(local / list[j][1]), over: local >= len }; }
      start += len;
    }
    return { j: 0, q, step: 0, lap: 0, over: true };
  },
  step(S, P, dt, emit) {
    if (P.mode === 'clocks') {
      // a note each time a hand passes the top
      const beats = (S.st * (S.bpm || 120)) / 60, c = Math.max(0.5, P.cycle);
      const pulsesA = Math.floor((beats * P.a) / c), pulsesB = Math.floor((beats * P.b) / c);
      const last = S.sc.last || [pulsesA, pulsesB, false];
      if (!S.sc.last) { S.sc.last = last; if (beats < 1e-6) { emit({ type: 'hit', ball: 0, x: 0, y: 0, angle: 0, pitch: 0.78, together: true }); emit({ type: 'hit', ball: 1, x: 0, y: 0, angle: 0, pitch: 0.3, together: true }); S.sc.flash = S.st; } return; }
      const hitA = pulsesA !== last[0], hitB = pulsesB !== last[1];
      if (hitA) { emit({ type: 'hit', ball: 0, x: 0, y: 0, angle: 0, pitch: 0.78, together: hitB }); S.sc.hits[0] = S.st; }
      if (hitB) { emit({ type: 'hit', ball: 1, x: 0, y: 0, angle: 0, pitch: 0.3, together: hitA }); S.sc.hits[1] = S.st; }
      if (hitA && hitB) S.sc.flash = S.st;
      S.sc.last = [pulsesA, pulsesB];
      return;
    }
    const w = this.where(S, P);
    if (w.q === S.sc.tick) return;
    S.sc.tick = w.q;
    if (w.over) return;
    const [hits, steps] = S.sc.rhythms[w.j];
    if (euclid(hits, steps)[w.step]) { emit({ type: 'hit', ball: w.step, x: 0, y: 0, angle: 0, pitch: 0.25 + (0.5 * w.step) / steps, vel: w.step === 0 ? 1 : 0.8 }); S.sc.flash = S.st; }
  },
  draw(S, P, D) {
    const { g, k } = D, { hw, hh } = S.W, R = Math.min(hw, hh) * 0.66;
    const at = (r, frac) => [D.X(r * Math.cos(Math.PI / 2 - TAU * frac)), D.Y(r * Math.sin(Math.PI / 2 - TAU * frac))];
    const glow = (t) => Math.exp(-(S.st - t) * 7);
    if (P.mode === 'clocks') {
      const beats = (S.st * (S.bpm || 120)) / 60, c = Math.max(0.5, P.cycle);
      const hands = [[R, P.a, P.color, 0], [R * 0.62, P.b, P.color2, 1]];
      for (const [r, laps, col, i] of hands) {
        g.strokeStyle = hexA(col, 0.35); g.lineWidth = 2 * k; g.beginPath(); g.arc(D.X(0), D.Y(0), r * D.R, 0, TAU); g.stroke();
        const fr = ((beats * laps) / c) % 1, [x, y] = at(r, fr);
        g.strokeStyle = hexA(col, 0.6); g.lineWidth = 2.4 * k; g.beginPath(); g.moveTo(D.X(0), D.Y(0)); g.lineTo(x, y); g.stroke();
        g.fillStyle = col; g.beginPath(); g.arc(x, y, (9 + 8 * glow(S.sc.hits[i])) * k, 0, TAU); g.fill();
      }
      const [tx, ty] = at(R * 1.12, 0);
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(tx, ty, 4 * k, 0, TAU); g.fill();
      const f = glow(S.sc.flash);
      if (f > 0.02) { g.strokeStyle = `rgba(255,255,255,${0.8 * f})`; g.lineWidth = 6 * k; g.beginPath(); g.arc(D.X(0), D.Y(0), R * 1.2 * D.R, 0, TAU); g.stroke(); }
      label(D, `${P.a} : ${P.b}`, D.X(0), D.Y(0), { size: 40, weight: 700, font: MONO });
      label(D, `cycle ${Math.floor(beats / c) + 1}`, D.X(0), D.Y(-R * 1.32), { size: 16, alpha: 0.7, font: MONO });
      return;
    }
    const w = this.where(S, P), [hits, steps] = S.sc.rhythms[w.j], pat = euclid(hits, steps);
    // the wheel
    g.strokeStyle = 'rgba(255,255,255,0.2)'; g.lineWidth = 1.4 * k; g.beginPath(); g.arc(D.X(0), D.Y(0), R * D.R, 0, TAU); g.stroke();
    // the polygon of the hits
    const idx = pat.map((h, i) => (h ? i : -1)).filter((i) => i >= 0);
    if (idx.length > 1) {
      g.fillStyle = hexA(P.color, 0.12 + 0.2 * glow(S.sc.flash)); g.strokeStyle = hexA(P.color, 0.9); g.lineWidth = 2.6 * k; g.lineJoin = 'round';
      g.beginPath(); idx.forEach((i, j) => { const [x, y] = at(R, i / steps); j ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); g.fill(); g.stroke();
    }
    for (let i = 0; i < steps; i++) {
      const [x, y] = at(R, i / steps), now = i === w.step && !w.over;
      g.fillStyle = pat[i] ? (now ? '#ffffff' : P.color) : hexA(P.color2, now ? 0.9 : 0.35);
      g.beginPath(); g.arc(x, y, (pat[i] ? (now ? 14 : 10) : now ? 8 : 5) * k, 0, TAU); g.fill();
    }
    // the hand
    const fr = ((S.st * (S.bpm || 120) * P.spb) / 60) % steps / steps, [hx, hy] = at(R * 0.86, w.over ? 0 : fr);
    g.strokeStyle = hexA(P.color2, 0.7); g.lineWidth = 2 * k; g.beginPath(); g.moveTo(D.X(0), D.Y(0)); g.lineTo(hx, hy); g.stroke();
    label(D, `E(${hits}, ${steps})`, D.X(0), D.Y(0), { size: 38, weight: 700, font: MONO });
    label(D, pat.map((h) => (h ? 'x' : '·')).join(' '), D.X(0), D.Y(-R * 1.3), { size: 22, font: MONO, color: P.color });
  },
  stats(S, P) {
    if (P.mode === 'clocks') return `${P.a} : ${P.b}`;
    const w = this.where(S, P), [h, n] = S.sc.rhythms[w.j];
    return `E(${h}, ${n}) · lap ${Math.min(w.lap + 1, Math.round(P.loops))}`;
  },
  formula: (P) => (P.mode === 'clocks' ? `${P.a} laps against ${P.b}` : 'hit on step i if (i·k mod n) < k'),
};

export const NUMBER_MUSIC = { numseq, rhythmwheel };
