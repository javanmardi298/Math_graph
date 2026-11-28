/**
 * MathWaves series: the 20 Shorts of the channel brief ("MathWaves — channel update brief",
 * November 2026), one preset each, named exactly as the video title.
 *
 *   A · What does ___ sound like?   10 presets
 *   B · Guess the shape              4 presets
 *   C · Why music works              6 presets
 *
 * Every preset follows the channel's standing rules: 9:16; the sound comes only from the
 * formula (echoes of the same curve, harmony, pan, chorus; a kick on the hits in the rhythmic
 * "R" versions); legato, low register over about two octaves, scales of the iwato family
 * (insen, kumoi, hirajoshi) unless the scale is the subject. The question is the hook line of
 * the first seconds and the formula is on screen; the explanation ("the result") is in the
 * About box and the YouTube description, never drawn on the video. Length 30 s (the pendulum
 * wave 60 s): change transport.duration for the length the owner chooses.
 */
import { SCIENCE_PRESETS } from './science.js';
import { SCIENCE2_PRESETS } from './science2.js';

export const MATHWAVES_CATEGORY = 'MathWaves series';
const SERIES = { A: 'What does ___ sound like?', B: 'Guess the shape', C: 'Why music works' };
const PHI = '1.6180339887';

/** The owner's sound: legato, echoes, chorus, low register over two octaves. */
const SOUND = (scale, o = {}) => ({
  master: 0.9, scale, root: o.root ?? 0, noteLow: o.lo ?? 36, noteHigh: o.hi ?? 60, glide: 40, articulation: 'legato',
  transpose: 0, eq: { low: 1, mid: 0, high: -1 }, drumKit: o.kit || 'classic',
  delay: { time: 0.375, feedback: 0.34, mix: 0.24, pingpong: true },
  mod: { type: 'chorus', rate: 0.45, depth: 0.5, mix: 0.32 },
  reverb: { decay: 3.6, mix: 0.32, tone: 0.6, preDelay: 0.02 },
  ...(o.audio || {}),
});

const DARK = {
  aspect: '9:16', background: '#05060c', gridColor: '#121626', axesColor: '#5a6380', showGrid: false, showAxes: false, showLabels: false,
  drawMode: 'trace', bloom: { enabled: true, strength: 0.6, radius: 0.4, threshold: 0.12 }, trail: { enabled: true, count: 160, size: 4 },
  marker: { shape: 'circle', size: 22, smoothing: 0.25, cursorLine: false }, backdrop: 'stars', backdropMotion: 'drift', tone: 'soft',
};

/** YouTube text in the brief's template. */
function youtube(it) {
  return {
    title: it.title,
    description: [it.question, '', it.result, '', `Formula: ${it.formula}`, `Series: ${SERIES[it.series]} · Part ${it.part}`, '', `#math #mathsounds #${it.topic}`].join('\n'),
    tags: ['math sounds', 'sound of math', 'math music', 'sonification', 'math visualization', ...it.tags].join(', '),
  };
}

/** Fields every MathWaves preset shares. */
function common(it) {
  return {
    name: it.title, $category: MATHWAVES_CATEGORY,
    hook: { text: it.first },
    youtube: youtube(it),
    about: { title: it.title, math: it.show, aha: it.result, why: `${SERIES[it.series]} · Part ${it.part}${it.rhythm ? ' · rhythmic test version (R): faster, a kick on every hit' : ''}`, sources: [{ label: 'MathWaves channel brief, November 2026', url: '' }] },
  };
}

/** A 2D / 3D formula preset. */
function graph(it, { layers, view, mode = '2d', D = 30, bpm = 84, scale = 'insen', sound = {}, visual = {}, sequence = null, hideUntil = 0, texts = [], keys = null, camera = { ending: 'off' } }) {
  return {
    ...common(it), mode, transport: { duration: D, bpm }, view,
    sequence: sequence || { enabled: false, past: 'keep' },
    layers: layers.map((l, i) => ({ samples: 4000, width: 3, colorMode: 'gradient', wave: 'glass-pad', volume: 0.8, harmony: 'octave', detune: 6, pan: [-0.35, 0.35, 0, -0.6, 0.6][i % 5], zMap: 'none', ...l })),
    visual: { ...DARK, loop: 'fade', loopSecs: 2.2, hideUntil, ...visual },
    camera,
    audio: SOUND(scale, sound),
    overlay: { layout: 4, name: { enabled: false }, formulas: { enabled: true, x: 0.5, y: 0.12, size: 1.05, fit: true }, texts },
    ...(keys ? { keyframes: { tracks: keys, autoKey: false } } : {}),
  };
}

/** A Circle Lab preset: one scene, or several in order (steps). */
function scene(it, { rule, lab, steps = null, D = 30, bpm = 84, scale = 'insen', sound = {}, instrument = 'warm-pad', length = 0.9, drum = 'off', palette = 'aurora', maxRate = 14, combine = 'sequence', caption = '' }) {
  const cfg = (r, l) => ({
    rule: r, lab: { [r]: l },
    look: { palette, background: '#05060c', ambience: false, counter: false, sparks: false, trail: 'lines', ringPulse: false, comet: false },
    sound: { instrument, pitch: 'angle', volume: 0.7, length, drum, maxRate },
    text: { formula: caption, counter: '', show: 'formula' },
  });
  const all = steps || [[rule, lab]];
  const [first, ...rest] = all.map(([r, l]) => cfg(r, l));
  return {
    ...common(it), mode: 'circle', transport: { duration: D, bpm },
    visual: { aspect: '9:16' },
    camera: { ending: 'off' },
    audio: SOUND(scale, sound),
    overlay: { layout: 4, name: { enabled: false } },
    circle: { ...first, combine, transition: 'dissolve', transitionSecs: 0.8, layers: rest.map((c, i) => ({ id: `S${i + 2}`, enabled: true, withPrev: false, cfg: c })) },
  };
}

const T = (text, start, end = 0, { x = 0.5, y = 0.72, size = 0.9, color = '#ffffff' } = {}) => ({
  id: `t${Math.round(start * 10)}-${text.length}-${Math.round(x * 100)}`, text, x, y, size, color, font: 'display', align: 'center', bold: true, box: true, glow: false, start, end,
});

/* A clone of another built-in preset with the channel's sound and text. */
const find = (list, name) => { const p = list.find((x) => x.name === name); if (!p) throw new Error(`mathwaves.js: no preset called "${name}"`); return structuredClone(p); };

/* ---------------------------------------------------------- shapes for B */

// constant-speed outlines (s = 0 … 4 once round the square, 0 … 3 the triangle, 0 … 10 the star)
const SQUARE = { x: 'clamp(2*tri(s/4), -1, 1)', y: 'clamp(2*tri(s/4 + 0.25), -1, 1)' };
const VERT = (k, n, r) => `${r}*cos(pi/2 + 2*pi*(${k})/${n})`;
const VERTY = (k, n, r) => `${r}*sin(pi/2 + 2*pi*(${k})/${n})`;
const TRIANGLE = { x: `lerp(${VERT('floor(s)', 3, 1)}, ${VERT('floor(s)+1', 3, 1)}, fract(s))`, y: `lerp(${VERTY('floor(s)', 3, 1)}, ${VERTY('floor(s)+1', 3, 1)}, fract(s))` };
const STAR_R = (k) => `if(mod(${k}, 2) < 0.5, 1, 0.42)`;
const STAR = { x: `lerp(${STAR_R('floor(s)')}*cos(pi/2 + pi*floor(s)/5), ${STAR_R('floor(s)+1')}*cos(pi/2 + pi*(floor(s)+1)/5), fract(s))`, y: `lerp(${STAR_R('floor(s)')}*sin(pi/2 + pi*floor(s)/5), ${STAR_R('floor(s)+1')}*sin(pi/2 + pi*(floor(s)+1)/5), fract(s))` };
const HEART = { x: '16*sin(s)^3/17', y: '(13*cos(s) - 5*cos(2*s) - 2*cos(3*s) - cos(4*s))/17 + 0.1' };
const ROSE = { x: 'cos(5*s)*cos(s)', y: 'cos(5*s)*sin(s)' };

/**
 * Three hidden shapes stacked top to bottom, played one after another, revealed together.
 * The rows are 2.4 apart and the note range is 50 semitones over the 10 units of the view, so
 * moving a row up by 2.4 is exactly an octave: each shape is played an octave the other way
 * and all three sound in the same register (their position gives nothing away). The rows sit
 * at 17 %, 41 % and 65 % of the height, above the part of the screen Shorts covers.
 */
const ROWS = [2.1, -0.3, -2.7];
const STACK_VIEW = { xMin: -2.8125, xMax: 2.8125, yMin: -6.2, yMax: 3.8 };
const STACK_SOUND = { lo: 26, hi: 76 };
const STACK_TEXTS = [T('1  ?', 0, 7, { y: 0.41, size: 1.4 }), T('2  ?', 7, 14, { y: 0.41, size: 1.4 }), T('3  ?', 14, 21, { y: 0.41, size: 1.4 }),
  T('1', 21, 0, { x: 0.14, y: 0.17 }), T('2', 21, 0, { x: 0.14, y: 0.41 }), T('3', 21, 0, { x: 0.14, y: 0.65 })];
function guessThree(shapes, { range, play = 7, colors = ['#5ee0ff', '#ff7ad9', '#ffd166'] }) {
  return shapes.map((sh, i) => {
    const off = ROWS[i];
    const shift = (e) => `${e} ${off >= 0 ? '+' : '-'} ${Math.abs(off)}`;
    return {
      name: `Shape ${i + 1}`, type: 'parametric', exprs: { x: sh.x, y: shift(sh.y), z: '0' }, range: { min: 0, max: range[i] },
      start: i * play + 0.001, end: (i + 1) * play, octave: [-1, 0, 1][i], color: colors[i], color2: colors[i], colorMode: 'solid', width: 4,
      caption: i ? '-' : 'pitch = height of the pen', harmony: 'off', samples: 3000,
    };
  });
}

/* ================================================================ series A */

const A1 = graph({
  series: 'A', part: 1, topic: 'goldenratio', tags: ['golden ratio', 'phi', 'lissajous', 'irrational numbers'],
  title: 'What does the golden ratio sound like? · Part 1', first: 'What does φ sound like?',
  show: 'Two voices: y = sin t and y = sin(φt), φ = 1.618…; together they draw a Lissajous curve that never closes.',
  result: 'The ratio is irrational, so the two voices never line up the same way twice.',
  question: 'What does the golden ratio sound like?', formula: `x = sin t, y = sin(φt), φ = ${PHI}`,
}, {
  view: { xMin: -1.3, xMax: 1.3, yMin: -2.31, yMax: 2.31 }, scale: 'insen',
  layers: [
    { name: 'sin(φt)', type: 'parametric', exprs: { x: 'sin(s)', y: `sin(${PHI}*s)` }, range: { min: 0, max: 60 }, samples: 9000, width: 2.4, color: '#ffd166', color2: '#ff7ad9', caption: 'x = sin t,  y = sin(φt)' },
    { name: 'sin(t)', type: 'parametric', exprs: { x: 'sin(s)', y: 'sin(s)' }, range: { min: 0, max: 60 }, samples: 2000, hidden: true, caption: '-', wave: 'warm-pad', volume: 0.55, octave: -1 },
  ],
});

const A2 = scene({
  series: 'A', part: 2, topic: 'fibonacci', tags: ['fibonacci', 'pisano period', 'modular arithmetic', 'pentagon'], rhythm: true,
  title: 'Why does the Fibonacci melody repeat? · Part 2', first: 'Fibonacci on 5 notes',
  show: 'F(n) mod 5 played on the five notes of the iwato scale; the dot jumps between the corners of a pentagon.',
  result: 'Every 20 notes it starts again: the remainders have to repeat.',
  question: 'Why does the Fibonacci melody repeat?', formula: 'F(n) = F(n−1) + F(n−2), mod 5',
}, { rule: 'numseq', lab: { mode: 'fibmod', mod: 5, terms: 61, nps: 1, color: '#ffd166', color2: '#5ee0ff' }, bpm: 120, scale: 'iwato', instrument: 'kalimba', length: 0.7, drum: 'kick', sound: { lo: 40, hi: 64 } });

const A3 = scene({
  series: 'A', part: 3, topic: 'collatz', tags: ['collatz conjecture', '3n+1', 'unsolved problem', 'number theory'],
  title: 'What does the Collatz problem sound like? · Part 3', first: 'Start at 27. Even: halve. Odd: 3n+1.',
  show: 'The Collatz path of 27, one note per step: the pitch is log of the value, the line climbs and falls.',
  result: '111 steps, up to 9,232, then down to 1. No one has proven every number ends at 1.',
  question: 'What does the Collatz problem sound like?', formula: 'n → n/2 if n is even, 3n + 1 if n is odd',
}, { rule: 'numseq', lab: { mode: 'collatz', start: 27, nps: 3, color: '#5ee0ff', color2: '#ff7ad9' }, bpm: 84, scale: 'kumoi', instrument: 'glass-pad', length: 0.6 });

const A4 = scene({
  series: 'A', part: 4, topic: 'primes', tags: ['prime numbers', 'ulam spiral', 'number theory'], rhythm: true,
  title: 'What do prime numbers sound like? · Part 4', first: 'One note for every prime',
  show: 'Counting 1 to 100 round the Ulam spiral: every prime lights up with a note and a kick.',
  result: '25 primes below 100, and no simple formula gives the next one.',
  question: 'What do prime numbers sound like?', formula: 'a note on every n with exactly two divisors',
}, { rule: 'primes', lab: { kind: 'ulam', max: 100, rate0: 4, accel: 1, all: 0.3, euler: false, size: 2.4 }, bpm: 120, scale: 'hirajoshi', instrument: 'kalimba', length: 0.6, drum: 'kick', palette: 'gold', caption: 'a note on every prime, n = 1 … 100' });

const lorenz = find(SCIENCE_PRESETS, 'The Butterfly Effect (Lorenz)');
const A5 = {
  ...lorenz, ...common({
    series: 'A', part: 5, topic: 'chaos', tags: ['butterfly effect', 'lorenz attractor', 'chaos theory'],
    title: 'What does the butterfly effect sound like? · Part 5', first: 'Two starts, 0.001 apart',
    show: 'The Lorenz system (σ = 10, ρ = 28, β = 8/3) from two starts 0.001 apart: one voice on the left, one on the right.',
    result: 'Lorenz, 1963: a 0.001 difference grows until the two voices share nothing.',
    question: 'What does the butterfly effect sound like?', formula: "x' = 10(y − x), y' = x(28 − z) − y, z' = xy − 8z/3",
  }),
  $category: MATHWAVES_CATEGORY, transport: { ...lorenz.transport, duration: 30, bpm: 84 },
  audio: SOUND('insen', { lo: 36, hi: 60 }),
  layers: lorenz.layers.map((l, i) => ({ ...l, name: i ? 'Start B (+0.001)' : 'Start A', sim: { ...l.sim, x0: i ? 1.001 : 1 }, pan: i ? 0.85 : -0.85, wave: i ? 'warm-pad' : 'glass-pad', octave: 0, harmony: 'octave', detune: 6, volume: 0.75 })),
  camera: { ...lorenz.camera, ending: 'off' },
  // its film keys were timed for 34 s: squeeze them into the 30 s of this video
  keyframes: { ...lorenz.keyframes, tracks: Object.fromEntries(Object.entries(lorenz.keyframes?.tracks || {}).map(([k, keys]) => [k, keys.map((x) => ({ ...x, time: +((x.time * 30) / lorenz.transport.duration).toFixed(3) }))])) },
};

const A6 = scene({
  series: 'A', part: 6, topic: 'goldenangle', tags: ['sunflower', 'golden angle', 'phyllotaxis', 'fibonacci'],
  title: 'What does a sunflower sound like? · Part 6', first: 'Turn 137.5° for every seed',
  show: 'Seeds placed at 137.5° from each other with r = √n, one note per seed; then the same with 137.0°.',
  result: 'The golden angle spreads seeds evenly. Half a degree off, and gaps open in spokes.',
  question: 'What does a sunflower sound like?', formula: 'angle = 137.5° × n,  r = √n',
}, { rule: 'phyllo', steps: [['phyllo', { angle: 137.508, max: 420, rate0: 4, accel: 1.16, color: 'golden' }], ['phyllo', { angle: 137.0, max: 420, rate0: 4, accel: 1.16, color: 'golden' }]], scale: 'insen', instrument: 'music-box', length: 0.5, palette: 'gold', maxRate: 10 });

const A7 = scene({
  series: 'A', part: 7, topic: 'pendulum', tags: ['pendulum wave', 'physics', 'harmonic motion'],
  title: 'What does a pendulum wave sound like? · Part 7', first: '15 pendulums. Wait for it.',
  show: 'x_k = sin(2π(51 + k)t/60), k = 0 … 14: each pendulum plays a note as it passes the middle; 60 seconds.',
  result: 'Each swings once more per minute than its neighbour, so after 60 s all 15 line up again.',
  question: 'What does a pendulum wave sound like?', formula: 'x_k = sin(2π(51 + k)t / 60)',
}, { rule: 'pendulum', lab: { count: 15, base: 51, cycle: 60, swing: 22 }, D: 60, scale: 'hirajoshi', instrument: 'kalimba', length: 0.5, palette: 'ocean', maxRate: 12 });

const A8 = scene({
  series: 'A', part: 8, topic: 'dragoncurve', tags: ['dragon curve', 'fractal', 'paper folding'],
  title: 'What does a dragon curve sound like? · Part 8', first: 'Fold a paper strip, again and again',
  show: 'The dragon curve, one fold more at every step; the height of the pen is the note.',
  result: 'The curve never crosses itself, however many folds.',
  question: 'What does a dragon curve sound like?', formula: 'f₁(z) = (1 + i)z/2,  f₂(z) = 1 − (1 − i)z/2',
}, { rule: 'lsystem', lab: { curve: 'dragon', steps: '0 1 2 3 4 5 6 7 8 9 10', every: 4, draw: 0.75, notes: 4 }, scale: 'kumoi', instrument: 'glass-pad', length: 0.5, palette: 'fire' });

const A9 = scene({
  series: 'A', part: 9, topic: 'recaman', tags: ['recaman sequence', 'integer sequences', 'unsolved problem'], rhythm: true,
  title: "What does Recamán's sequence sound like? · Part 9", first: 'Go back if you can. If not, jump forward.',
  show: 'a(n) = a(n−1) − n if that is positive and new, else a(n−1) + n; drawn as half-circle arcs.',
  result: 'Nobody knows if every number eventually appears.',
  question: "What does Recamán's sequence sound like?", formula: 'a(n) = a(n−1) − n, else a(n−1) + n',
}, { rule: 'numseq', lab: { mode: 'recaman', terms: 61, nps: 1, color: '#ff7ad9', color2: '#5ee0ff' }, bpm: 120, scale: 'insen', instrument: 'kalimba', length: 0.7, drum: 'kick' });

const foxes = find(SCIENCE2_PRESETS, 'Foxes and Rabbits (Lotka–Volterra)');
const fox = foxes.layers[0];
const A10 = {
  ...foxes, ...common({
    series: 'A', part: 10, topic: 'ecology', tags: ['lotka volterra', 'predator prey', 'differential equations'],
    title: 'What do foxes and rabbits sound like? · Part 10', first: 'More rabbits, then more foxes…',
    show: 'Lotka–Volterra: the rabbits are one voice, the foxes the other (rabbits across, foxes up).',
    result: 'The foxes always peak after the rabbits, cycle after cycle.',
    question: 'What do foxes and rabbits sound like?', formula: "r' = 1.1r − 0.4rf,  f' = 0.1rf − 0.4f",
  }),
  $category: MATHWAVES_CATEGORY, transport: { ...foxes.transport, duration: 30, bpm: 84 },
  audio: SOUND('kumoi', { lo: 36, hi: 60 }),
  layers: [
    { ...fox, name: 'Foxes', wave: 'warm-pad', volume: 0.75, octave: 0, harmony: 'octave', detune: 6, pan: 0.5 },
    // the rabbits' voice: the same system with the roles swapped, so its height is the number of rabbits
    { ...fox, name: 'Rabbits', exprs: { x: '0.1*x*y-0.4*x', y: '1.1*y-0.4*x*y', z: '0' }, sim: { ...fox.sim, x0: fox.sim.y0, y0: fox.sim.x0, cx: fox.sim.cy, cy: fox.sim.cx }, hidden: true, caption: '-', wave: 'glass-pad', volume: 0.6, octave: 1, pan: -0.5 },
  ],
  camera: { ...foxes.camera, ending: 'off' },
};

/* ================================================================ series B */

const B1 = graph({
  series: 'B', part: 1, topic: 'shapes', tags: ['guess the shape', 'geometry', 'math quiz'],
  title: 'Circle, square or triangle? Guess by ear · Part 1', first: '3 sounds. Which one is the square?',
  show: 'Three hidden outlines traced at the same steady speed, the height of the pen as the pitch; then they appear.',
  result: 'Flat sides hold one note. A circle never stops gliding.',
  question: 'Circle, square or triangle? Which sound is the square?', formula: 'pitch = height of the pen, steady speed',
}, {
  view: STACK_VIEW, scale: 'insen', sound: STACK_SOUND, hideUntil: 21,
  layers: guessThree([{ x: 'cos(s)', y: 'sin(s)' }, SQUARE, TRIANGLE], { range: [4 * Math.PI, 8, 6] }),
  visual: { drawMode: 'full', loop: 'off', trail: { enabled: false } },
  texts: STACK_TEXTS,
});

const B2 = scene({
  series: 'B', part: 2, topic: 'irrationalnumbers', tags: ['pi', 'square root of 2', 'repeating decimals', 'math quiz'],
  title: 'π, √2 or 1/7: which melody repeats? · Part 2', first: 'One of these melodies repeats. Which?',
  show: 'The digits 0 to 9 on ten notes (two octaves of the iwato scale): three melodies one after another, then the numbers appear.',
  result: 'Only 1/7 repeats (142857…). π and √2 are irrational: their digits never loop.',
  question: 'π, √2 or 1/7: which melody repeats?', formula: 'digit d → note d of the scale',
}, { rule: 'numseq', lab: { mode: 'digits', consts: 'pi sqrt2 1/7', per: 16, reveal: true, nps: 1, color: '#5ee0ff', color2: '#ff7ad9' }, bpm: 120, scale: 'iwato', instrument: 'kalimba', length: 0.6 });

const B3 = graph({
  series: 'B', part: 3, topic: 'polarcurves', tags: ['guess the shape', 'heart curve', 'rose curve', 'math quiz'],
  title: 'Heart, flower or star? Guess by ear · Part 3', first: 'Guess the shape from its melody',
  show: 'Three familiar curves played hidden, the height of the pen as the pitch; then they appear.',
  result: 'Same scale, different paths: the shape lives in the order of the notes.',
  question: 'Heart, flower or star? Guess the shape from its melody', formula: 'pitch = height of the pen',
}, {
  view: STACK_VIEW, scale: 'hirajoshi', sound: STACK_SOUND, hideUntil: 21,
  layers: guessThree([HEART, ROSE, STAR], { range: [4 * Math.PI, 2 * Math.PI, 20], colors: ['#ff5c8a', '#ffd166', '#8cff5a'] }),
  visual: { drawMode: 'full', loop: 'off', trail: { enabled: false } },
  texts: STACK_TEXTS,
});

/** Kepler orbit with a = 1 and eccentricity e as a flow: z is the eccentric anomaly, so the pen keeps Kepler's timing. */
const kepler = (e) => {
  const b = Math.sqrt(1 - e * e).toFixed(6), d = `(1 - ${e}*cos(z))`;
  return { x: `-sin(z)/${d}`, y: `${b}*cos(z)/${d}`, z: `1/${d}` };
};
const orbits = [0.967, 0.017, 0.206].map((e, i) => ({
  name: `Orbit ${i + 1}`, type: 'ode', exprs: kepler(e), range: { min: 0, max: 1 },
  sim: { x0: 1 - e, y0: 0, z0: 0, dt: 0.002, skip: 0, scale: 1, cx: -e, cy: -ROWS[i], cz: 0, up: 'y', alpha: 0.35 },
  samples: 6300, start: i * 7 + 0.001, end: (i + 1) * 7, octave: [-1, 0, 1][i], color: ['#ffd166', '#5ee0ff', '#ff7ad9'][i], color2: ['#ffd166', '#5ee0ff', '#ff7ad9'][i], colorMode: 'solid', width: 3.5, harmony: 'off',
  caption: ['e = 0.967', 'e = 0.017', 'e = 0.206'][i],
}));
const B4 = graph({
  series: 'B', part: 4, topic: 'kepler', tags: ['kepler', 'orbits', 'comet', 'astronomy', 'math quiz'],
  title: 'Earth, Mercury or a comet? Guess by ear · Part 4', first: 'Which one is the comet?',
  show: 'Three orbits with eccentricity 0.017 (Earth), 0.206 (Mercury) and 0.967 (a comet like Halley’s), timed as Kepler says, played hidden; the height is the pitch.',
  result: "Equal areas in equal times: the comet races near the Sun and crawls far away (Kepler's 2nd law).",
  question: 'Earth, Mercury or a comet? Which one is the comet?', formula: 'M = E − e·sin E  (Kepler)',
}, {
  view: STACK_VIEW, scale: 'insen', sound: STACK_SOUND, hideUntil: 21,
  layers: orbits,
  visual: { drawMode: 'full', loop: 'off', trail: { enabled: false } },
  texts: STACK_TEXTS,
});

/* ================================================================ series C */

const CURVE = { y: 'sin(x) + 0.45*sin(3*x + 0.6)' };
const same = (n, o = {}) => Array.from({ length: n }, (_, i) => ({ name: `Scale ${i + 1}`, type: 'function', exprs: { ...CURVE, z: '0' }, range: { min: 0, max: 4 * Math.PI }, color: '#5ee0ff', color2: '#c58cff', caption: i ? '-' : 'y = sin x + 0.45 sin(3x + 0.6)', ...o }));
const scaleKeys = (list, D) => ({ 'audio.scale': list.map((s, i) => ({ time: +((i * D) / list.length).toFixed(3), value: s, ease: 'hold' })) });

const C1 = graph({
  series: 'C', part: 1, topic: 'musictheory', tags: ['pentatonic scale', 'iwato scale', 'japanese scale', 'music theory'],
  title: 'Why does this 5-note scale sound so dark? · Part 1', first: 'Same curve. Two scales.',
  show: 'One curve played twice: first on the major pentatonic (C D E G A), then on iwato (C D♭ F G♭ B♭).',
  result: 'Major pentatonic has no half-steps. Iwato has two: that is the shadow you hear.',
  question: 'Why does this 5-note scale sound so dark?', formula: 'y = sin x + 0.45 sin(3x + 0.6)',
}, {
  view: { xMin: 0, xMax: 4 * Math.PI, yMin: -2, yMax: 2 }, scale: 'pentatonic', sound: { lo: 36, hi: 60 },
  sequence: { enabled: true, past: 'hide' }, layers: same(2), keys: scaleKeys(['pentatonic', 'iwato'], 30),
  texts: [T('C D E G A', 0.5, 15, { y: 0.66 }), T('C D♭ F G♭ B♭', 15, 0, { y: 0.66 })],
});

const C2 = graph({
  series: 'C', part: 2, topic: 'musictheory', tags: ['musical scales', 'major minor', 'hirajoshi', 'music theory'],
  title: 'One curve, four scales: which mood wins? · Part 2', first: 'Vote in the comments: 1, 2, 3 or 4?',
  show: 'The same curve four times: on major, minor, iwato and hirajoshi.',
  result: 'The curve never changes. Only the scale it snaps to does.',
  question: 'One curve, four scales: which mood wins?', formula: 'y = sin x + 0.45 sin(3x + 0.6)',
}, {
  view: { xMin: 0, xMax: 4 * Math.PI, yMin: -2, yMax: 2 }, scale: 'major', sound: { lo: 36, hi: 60 },
  sequence: { enabled: true, past: 'hide' }, layers: same(4), keys: scaleKeys(['major', 'minor', 'iwato', 'hirajoshi'], 30),
  texts: [T('1', 0, 7.5, { y: 0.66, size: 1.3 }), T('2', 7.5, 15, { y: 0.66, size: 1.3 }), T('3', 15, 22.5, { y: 0.66, size: 1.3 }), T('4', 22.5, 0, { y: 0.66, size: 1.3 })],
});

const C3 = scene({
  series: 'C', part: 3, topic: 'rhythm', tags: ['euclidean rhythm', 'tresillo', 'cinquillo', 'cuban music', 'music theory'], rhythm: true,
  title: 'Spread 3 beats evenly over 8. Recognize it? · Part 3', first: '3 beats, 8 steps, as even as possible',
  show: 'A wheel of 8 steps: the Euclidean rhythm E(3, 8), then E(5, 8); a note and a kick on every hit.',
  result: "Euclid's algorithm gives the tresillo (3 in 8) and the cinquillo (5 in 8) of Cuban music.",
  question: 'Spread 3 beats evenly over 8. Recognize it?', formula: 'hit on step i if (i·k mod n) < k',
}, { rule: 'rhythmwheel', lab: { mode: 'euclid', rhythms: '3/8 5/8', loops: 6, spb: 2 }, bpm: 96, scale: 'hirajoshi', instrument: 'kalimba', length: 0.5, drum: 'kick', palette: 'gold' });

const C4 = scene({
  series: 'C', part: 4, topic: 'polyrhythm', tags: ['polyrhythm', '3 against 2', 'hemiola', 'music theory'],
  title: 'What does 3 against 2 look like? · Part 4', first: 'Two clocks: one ticks 3, the other 2',
  show: 'Two hands on two circles at a speed ratio of 3 : 2, a note each time one passes the top.',
  result: 'They line up every 6 pulses: the least common multiple of 2 and 3.',
  question: 'What does 3 against 2 look like?', formula: '3 laps against 2 in the same time',
}, { rule: 'rhythmwheel', lab: { mode: 'clocks', a: 3, b: 2, cycle: 2 }, bpm: 90, scale: 'insen', instrument: 'kalimba', length: 0.6 });

const C5 = scene({
  series: 'C', part: 5, topic: 'harmonics', tags: ['harmonics', 'overtones', 'standing waves', 'music theory'],
  title: 'Every note hides a chord. Hear it? · Part 5', first: 'One string, six harmonics',
  show: 'A string vibrating in modes 1 to 6: y = sin(nπx)·cos(nt); each mode plays its note: C2, C3, G3, C4, E4, G4.',
  result: 'Harmonics 4, 5 and 6 make a major chord, hidden in every plucked string.',
  question: 'Every note hides a chord. Hear it?', formula: 'y = sin(nπx)·cos(nt),  n = 1 … 6',
}, { rule: 'string', lab: { modes: '1 2 3 4 5 6', every: 8, base: 36, labels: true }, bpm: 96, scale: 'insen', instrument: 'strings-bowed', length: 1.6, palette: 'ocean' });

const C6 = scene({
  series: 'C', part: 6, topic: 'musictheory', tags: ['circle of fifths', 'pythagorean comma', 'tuning', 'music theory'],
  title: 'Why does a piano have 12 notes? · Part 6', first: 'Stack 12 perfect fifths',
  show: 'Twelve perfect fifths stacked one on another (each ×3/2) go round the circle and almost come back after 7 octaves.',
  result: '(3/2)^12 ≈ 129.7, almost 2^7 = 128: twelve fifths nearly close the circle.',
  question: 'Why does a piano have 12 notes?', formula: '(3/2)^12 ≈ 2^7',
}, { rule: 'fifths', lab: { mode: 'comma', steps: 12, every: 4, chord: 'note', base: 36, labels: true }, bpm: 96, scale: 'insen', instrument: 'warm-pad', length: 1.2 });

export const MATHWAVES_PRESETS = [A1, A2, A3, A4, A5, A6, A7, A8, A9, A10, B1, B2, B3, B4, C1, C2, C3, C4, C5, C6];
