/**
 * Central app state. Every subsystem (renderer, audio, UI) reads from this one
 * object and listens for changes, so presets are just snapshots of it.
 */

import { applyShorts } from './shorts-prefs.js';
import { defaultCircle } from './circle/sim.js';
import { COORDS_DEFAULTS } from './render/coords.js';
import { MOTION_DEFAULTS } from './audio/motion.js';
import { asText } from './export/youtube.js';

let nextId = 1;

/** Layer types and the formulas each one uses. */
export const LAYER_TYPES = {
  function: { label: 'y = f(x)', fields: [['y', 'y(x) ='], ['z', 'z(x) =']], vars: ['x'] },
  parametric: { label: 'Parametric', fields: [['x', 'x(s) ='], ['y', 'y(s) ='], ['z', 'z(s) =']], vars: ['s'] },
  polar: { label: 'Polar r(θ)', fields: [['r', 'r(θ) ='], ['z', 'z(θ) =']], vars: ['theta'] },
  surface: { label: 'Surface (3D)', fields: [['f', 'height(x,y) ='], ['path', 'path y(x) =']], vars: ['x', 'y'] },
  // a flow: dx/ds, dy/ds, dz/ds solved step by step from a starting point (strange attractors, orbits, spirals)
  ode: { label: 'Flow (differential equations)', fields: [['x', 'dx/ds ='], ['y', 'dy/ds ='], ['z', 'dz/ds =']], vars: ['x', 'y', 'z', 's'] },
  // a map: the next point from the last one, repeated many times; drawn as a cloud of points
  map: { label: 'Map (iterated, cloud of points)', fields: [['x', 'next x ='], ['y', 'next y ='], ['z', 'next z =']], vars: ['x', 'y', 'z', 'n'] },
  // a surface given by two parameters (Möbius strip, Klein bottle, shells, orbitals); the pen follows v(u)
  psurface: { label: 'Surface (u, v)', fields: [['x', 'x(u,v) ='], ['y', 'y(u,v) ='], ['z', 'z(u,v) ='], ['pv', 'pen path v(u) =']], vars: ['u', 'v'] },
};

/** Settings of flows and maps: start point, step, warm-up, and how the result is placed (scale, centre, which axis is up). */
export const SIM_DEFAULTS = { x0: 0.1, y0: 0, z0: 0, dt: 0.01, skip: 20, scale: 1, cx: 0, cy: 0, cz: 0, up: 'y', alpha: 0.35 };
/** Settings of (u, v) surfaces: the v range and the mesh detail; u uses the layer's range. */
export const SURF_DEFAULTS = { vMin: 0, vMax: Math.PI * 2, nu: 96, nv: 48, solid: 0.16, wire: 0.45 };

/** Variables every formula may use in addition to its own. */
export const GLOBAL_VARS = ['t', 'a', 'b', 'c', 'd'];

export const LAYER_COLORS = ['#22e4ff', '#ff3d9a', '#ffd23d', '#8cff5a'];

export function createLayer(overrides = {}) {
  const i = (nextId - 1) % LAYER_COLORS.length;
  const layer = {
    id: `L${nextId++}`,
    name: `Layer ${nextId - 1}`,
    enabled: true,
    type: 'function',
    exprs: { y: 'sin(2x)', z: '0', x: '3cos(s)', r: '2 + cos(4theta)', f: 'sin(x)cos(y)', path: 'sin(x)' },
    range: { min: 0, max: Math.PI * 2 },
    colorMode: 'solid', // solid | gradient | rainbow | pitch
    color: LAYER_COLORS[i],
    color2: LAYER_COLORS[(i + 1) % LAYER_COLORS.length],
    width: 4,
    style: 'line', // line | dashed | dots
    fill: 'none', // none | under (the area between the curve and y = 0) | origin (the area swept from the origin); grows with the pen
    fillAlpha: 0.3, fillColor: '', // '' = the layer's colour
    readout: 'none', // a live number on the video: none | area | value | slope | length | x (see overlay.readout)
    wave: 'sine', // sine | square | sawtooth | triangle
    volume: 0.6,
    octave: 0,
    pitchFrom: 'height', // height: the curve's height is the pitch | melody: a written melody, note by note along the drawing
    melody: 'ode', notes: '', melodyLoops: 1, // which melody (circle/sound.js MELODIES; 'custom' = notes), and how many times it plays during the layer
    pan: 0,
    harmony: 'off', // parallel notes: off | octave | fifth | power | major | minor | seventh … (instruments.js HARMONIES)
    detune: 0, // cents between two copies of the sound (0 = one copy): thick, chorus-like
    zMap: 'volume', // what the Z coordinate controls: volume | pan | none
    volExpr: '', // loudness over the drawing as a formula, 0 … 1.5 ('' = none): x y z of the pen, u = 0 … 1 along the layer, t = seconds
    motion: { ...MOTION_DEFAULTS }, // motion sound: speed, turns, place and turning points of the pen shape the sound (audio/motion.js)
    mute: false,
    solo: false,
    withPrev: false, // in "one after another": play together with the layer above
    caption: '', // the formula text shown on the video ('' = automatic); Shift+Enter breaks a line
    captionStart: 0, captionEnd: 0, // when that text is on screen (seconds; 0 = from the start / to the end)
    start: 0, end: 0, // when the layer plays (seconds; 0 = from the start / to the end of the video)
    drawFor: 0, // with a time window: finish drawing after this many seconds, then stay (0 = draw over the whole window)
    samples: 900,
    sim: { ...SIM_DEFAULTS },
    surf: { ...SURF_DEFAULTS },
    hidden: false, // draw nothing (the layer only plays: a chord at the end, a bass line …)
    ...overrides,
  };
  layer.exprs = { ...createLayer.defaults, ...layer.exprs };
  layer.motion = { ...MOTION_DEFAULTS, ...(overrides.motion || {}) };
  layer.sim = { ...SIM_DEFAULTS, ...(overrides.sim || {}) };
  layer.surf = { ...SURF_DEFAULTS, ...(overrides.surf || {}) };
  return layer;
}
createLayer.defaults = { y: '0', z: '0', x: '0', r: '1', f: '0', path: '0', pv: '0' };

export function defaultState() {
  return {
    name: 'Untitled',
    mode: '2d',
    theme: 'dark',
    transport: { duration: 16, speed: 1, loop: true, bpm: 120 },
    view: { xMin: 0, xMax: 8, yMin: -4, yMax: 4 },
    params: { a: 1, b: 1, c: 1, d: 1 },
    layers: [createLayer({ exprs: { y: '3 * exp(-12 * mod(x, 0.5)) - 1.5' } })],
    visual: {
      background: '#04050a',
      gridColor: '#1d2440',
      axesColor: '#4a5784',
      showGrid: true,
      showAxes: true,
      showLabels: true,
      drawMode: 'trace', // full | trace | ghost
      bloom: { enabled: true, strength: 1.1, radius: 0.5, threshold: 0.05 },
      trail: { enabled: true, count: 160, size: 6 },
      marker: { shape: 'circle', size: 26, image: null, cursorLine: true, smoothing: 0.35, lens: 0 }, // lens: a thin circle round the pen (fraction of the frame width, 0 = none)
      fog: { enabled: false, density: 0.04 },
      dof: { enabled: false, focus: 14, aperture: 0.6 },
      motionBlur: { enabled: false, amount: 0.75 },
      caption: true,
      showNotes: false, // note names in the caption and the top bar
      analyzer: 'off', // spectrum | wave | off
      hideUntil: 0, // seconds: hide the curves (not the sound) until then, for guess-the-shape videos
      // backdrop: a painted background behind the drawing (solid = the plain colour above).
      // fx: how the curve is drawn: off | glitch (red / green / cyan copies, chromatic aberration) |
      // string (faint strings from the centre to the curve) | web (laser web from the pen, fading tail) |
      // glitchString (both), plus prism, echo, kaleido, ink, beads (see render/fx-styles.js). intensity: brightness of the copies. tail: the lit part of the curve behind the pen (fraction); hold: seconds
      // at the end in which the whole curve lights up (the final plan).
      backdrop: 'solid', backdropColor: '#4f6bff',
      fx: { style: 'off', tail: 0.3, offset: 3.2, strings: 90, stringAlpha: 0.16, hold: 2, intensity: 1, copies: 6 },
      tone: 'off', exposure: 1, // tone: soft = bright overlaps roll off instead of clipping to white
      coords: { ...COORDS_DEFAULTS }, // coordinate background in the drawing's own units: graph paper, polar, complex plane … (render/coords.js)
      backdropMotion: 'still', // still | drift | spin | breathe | zoom (periodic over the video, loops stay seamless)
      // loop: off | wrap (a lit tail chases itself round a closed curve: start = end) | fade (fades in and out)
      loop: 'off', loopSecs: 2.5,
      letterbox: 0, // cinema bars, 0 … 1 (keyframeable)
      aspect: '16:9', // fill | 16:9 | 9:16 | 1:1 | 4:5
    },
    // punch: zoom bump on every kick (0..1); track: how closely the camera follows the
    // drawing pen (0..1, both modes); trackLayer: whose pen (0 = the layer drawing now, n = layer n);
    // roll: tilt in degrees. All of them can be keyframed.
    camera: { ending: 'auto', endingSecs: 1.8, endingBars: 0, autoRotate: false, rotateSpeed: 0.8, fov: 45, follow: false, punch: 0, track: 0, trackLayer: 0, trackSpeed: 0.06, roll: 0, zoom: 1, push: 0, breathe: 0, drift: 0, shake: 0, sway: 0, spin: 0 },
    audio: {
      master: 0.7,
      noteLow: 36,
      noteHigh: 84,
      scale: 'continuous',
      root: 0,
      glide: 25,
      articulation: 'legato', // legato | pluck
      tuning: 440, // A4 in Hz (432 = the "calm" tuning some channels use)
      transpose: 0, // semitones added to every note after the scale (key changes, keyframeable)
      customScale: '0 2 4 5 7 9 11', // the steps of the scale called `custom` (semitones, 702c cents or 3/2 ratios)
      eq: { low: 0, mid: 0, high: 0 }, // master tone in dB: low shelf 160 Hz, bell 1.1 kHz, high shelf 5.2 kHz
      drumKit: 'classic', // classic | 808 | acoustic | techno | lofi (audio/drums.js KITS)
      // lfo: wah, the cutoff swings by this fraction at lfoRate Hz
      filter: { type: 'lowpass', cutoff: 9000, q: 0.8, lfo: 0, lfoRate: 0.5 },
      distortion: 0,
      crush: 0, // lo-fi bit reduction 0..1
      mod: { type: 'off', rate: 0.6, depth: 0.5, mix: 0.5 }, // off | chorus | flanger | phaser
      motion: { tremolo: 0, tremoloRate: 5, autopan: 0, panRate: 0.25 },
      trip: { amount: 0, rate: 0.09 }, // psychedelic: a deep resonant phaser and tape-wobbling echoes that smear and darken, 0 … 1
      pump: { amount: 0, rate: 1 }, // sidechain duck every `rate` beats at the project tempo
      drone: { volume: 0, octave: 2, fifth: true, bright: 0.4 }, // root (+ fifth) held under everything
      delay: { time: 0.28, feedback: 0.3, mix: 0.15, pingpong: false },
      reverb: { decay: 2.6, mix: 0.25, tone: 1, preDelay: 0 }, // tone: 1 = bright (classic), 0 = dark hall
    },
    // Export. fileName '' = use the project name. subframes > 1 = real motion blur
    // (each video frame averages several sub-frames, like a film camera's shutter).
    // gpuEncoder: use the graphics card's video encoder (faster, but crashes some drivers).
    // engine: auto = ffmpeg on the local server when available, else the browser's encoder.
    // hook: Shorts opening (teaser of the finished picture + hook line + flash/boom at the cut);
    // outro: seconds of fade to black at the end. Both apply to every exported video.
    record: {
      resolution: '1080p', fps: 60, fromStart: true, fileName: '', quality: 'high', subframes: 1, gpuEncoder: false, engine: 'auto', batchVideosOnly: false,
      hook: { enabled: true, teaser: 0.8, flash: true, impact: true }, outro: 0.6, loop: false, loopBlend: 0.8,
    },
    // The hook line shown over the first ~2 s of a video ('' = the YouTube title without hashtags).
    hook: { text: '' },
    // Circle Lab (mode 'circle'): bouncing / chord / polyrhythm simulations with a note per hit.
    circle: defaultCircle(),
    // YouTube Shorts metadata, saved with the preset and written next to exported videos
    // (never drawn into the video). Empty fields are filled with a suggestion at export.
    youtube: { title: '', description: '', tags: '' },
    // Text on the video. x/y are fractions of the frame (null = automatic position),
    // size is a multiplier. Text boxes are positioned by their centre.
    overlay: {
      // layout 2: formulas top left, preset name top centre; title, subtitle, notes and analyzer off.
      layout: 4,
      title: { enabled: false, text: '', subtitle: false, subtitleText: '', x: null, y: null, size: 1, color: '' },
      formulas: { enabled: true, x: null, y: null, size: 1, fit: true, start: 0, end: 0, math: false }, // fit: shrink to stay inside the frame; math: typeset captions as formulas (\\frac{a}{b}, x^2, \\pi …)
      name: { enabled: true, x: null, y: null, size: 1, color: '' },
      analyzer: { x: null, y: null, size: 1 },
      // legend: one row naming the layers (and the drums); readout: the live number of layers that ask for one;
      // axes: the letters at the ends of the axes ('' = none); drumTicks: a tick for every drum hit under the graph
      legend: { enabled: false, x: null, y: null, size: 1 },
      readout: { x: null, y: null, size: 1, digits: 3 },
      axes: { x: '', y: '' },
      drumTicks: false,
      texts: [],
    },
    // Layer playback: all together, or one after another (each gets an equal slice of the timeline).
    sequence: { enabled: false, past: 'ghost' }, // past: ghost | keep | hide
    // Beat grid: sample the pitch once per step so curves become rhythmic notes.
    rhythm: { enabled: false, division: '1/8', gate: 0.8, swing: 0, showGrid: true },
    // Drum kit triggered by events on a source layer's curve (or by the clock).
    // Each piece fires on a trigger (drum-scanner.js TRIGGERS); `pattern` reads its row of `patterns`
    // (x = hit, X = accent, o = soft, . = rest; one character per sixteenth note). showTicks draws the hits.
    drums: { enabled: false, source: 0, volume: 0.8, kick: 'valley', snare: 'peak', hat: 'step', clap: 'off', openhat: 'off', tom: 'off', perc: 'off', sensitivity: 0.08, pulse: true,
      patterns: { kick: 'X...x...x...x...', snare: '....X.......X...', hat: 'x.x.x.x.x.x.x.x.', clap: '', openhat: '', tom: '', perc: '' } },
    // Keyframe animation: { tracks: { [path]: [{ time, value, ease }] } }
    keyframes: { tracks: {}, autoKey: false },
    // Story beats: named moments on the timeline ({ time, label }); keys snap to them when dragged
    markers: [],
  };
}

/** Get / set a value by dotted path, e.g. "visual.bloom.strength". */
export function getPath(obj, path) {
  return path.split('.').reduce((o, k) => (o == null ? o : o[k]), obj);
}
function setPath(obj, path, value) {
  const keys = path.split('.');
  const last = keys.pop();
  const target = keys.reduce((o, k) => o[k], obj);
  target[last] = value;
}

/** Deep-merge a (possibly partial or older) snapshot over defaults. */
export function mergeDeep(base, patch) {
  if (Array.isArray(patch)) return patch;
  if (patch && typeof patch === 'object' && base && typeof base === 'object' && !Array.isArray(base)) {
    const out = { ...base };
    for (const k of Object.keys(patch)) out[k] = mergeDeep(base[k], patch[k]);
    return out;
  }
  return patch === undefined ? base : patch;
}

/** Bring presets saved before layout 2 to the current on-screen text defaults. */
function applyLayout2(st) {
  st.visual.analyzer = 'off';
  st.visual.showNotes = false;
  Object.assign(st.overlay.title, { enabled: false, subtitle: false });
  Object.assign(st.overlay.formulas, { enabled: true, x: null, y: null });
  st.overlay.layout = 2;
}

/** Top of the area YouTube Shorts covers with the channel name and caption (fraction of height). */
export const SHORTS_SAFE_BOTTOM = 0.74;

/** Layout 3: on vertical videos, captions sit above the area Shorts covers. */
function applyLayout3(st) {
  if (['9:16', '4:5'].includes(st.visual.aspect)) {
    for (const t of st.overlay.texts || []) if (t.y > 0.72) t.y = 0.7;
  }
  st.overlay.layout = 3;
}

/** Layout 4 (older): the hook was off unless a preset asked for it. It is now a channel-wide setting (shorts-prefs.js). */
function applyLayout4(st) {
  st.overlay.layout = 4;
}

class Store {
  constructor() {
    this.state = defaultState();
    applyShorts(this.state.record);
    this.listeners = new Set();
  }
  /** Subscribe to changes. fn(path) — path is "*" when everything changed (preset load). */
  on(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
  emit(path) {
    for (const fn of this.listeners) fn(path);
  }
  get(path) {
    return getPath(this.state, path);
  }
  set(path, value) {
    setPath(this.state, path, value);
    this.emit(path);
  }
  /** Replace the whole state from a preset/snapshot (missing keys fall back to defaults). */
  load(snapshot) {
    const merged = normalize(snapshot);
    applyShorts(merged.record); // the hook and fade-out follow the channel setting, not the preset
    this.state = merged;
    this.emit('*');
  }
  snapshot() {
    return structuredClone(this.state);
  }
}

/** A complete state from a saved or partial preset (missing settings get the defaults). */
export function normalize(snapshot) {
  const merged = mergeDeep(defaultState(), structuredClone(snapshot));
  merged.markers = (Array.isArray(merged.markers) ? merged.markers : []).filter((m) => m && Number.isFinite(+m.time)).map((m) => ({ time: +m.time, label: asText(m.label, ' ') || 'Beat' })).sort((x, y) => x.time - y.time);
  // Text fields that some presets store as lists (tags: ['a', 'b']) are always text here
  const yt = merged.youtube = merged.youtube && typeof merged.youtube === 'object' && !Array.isArray(merged.youtube) ? merged.youtube : {};
  yt.title = asText(yt.title, ' ');
  yt.description = asText(yt.description, '\n');
  yt.tags = asText(yt.tags);
  merged.hook = { ...(merged.hook && typeof merged.hook === 'object' ? merged.hook : {}), text: asText(typeof merged.hook === 'string' ? merged.hook : merged.hook?.text, ' ') };
  if ((snapshot.overlay?.layout ?? 1) < 2) applyLayout2(merged);
  if ((snapshot.overlay?.layout ?? 1) < 3) applyLayout3(merged);
  if ((snapshot.overlay?.layout ?? 1) < 4) applyLayout4(merged);
  // Circle layers: each one a complete circle setting (older or partial ones get the defaults)
  merged.circle.layers = (merged.circle.layers || []).map((l, i) => ({
    id: l.id || `C${i + 1}`, enabled: l.enabled !== false, withPrev: !!l.withPrev, start: +l.start || 0, end: +l.end || 0, opacity: l.opacity == null ? 1 : Math.max(0, Math.min(1, +l.opacity || 0)), blend: l.blend || 'normal', cfg: mergeDeep(defaultCircle(), { ...(l.cfg || {}), layers: [] }),
  }));
  merged.layers = (merged.layers || []).map((l) => createLayer({ ...l, id: undefined, exprs: { ...l.exprs } }));
  merged.layers.forEach((l, i) => { l.id = `L${Date.now().toString(36)}${i}`; });
  return merged;
}

export const store = new Store();
