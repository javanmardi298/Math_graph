/**
 * Coordinate backgrounds: the mathematical paper a drawing belongs on, in the drawing's own units.
 * The lines are real: a curve that passes the ring marked 2 is at distance 2.
 *
 *   cartesian  graph paper: fine and main lines, numbered axes          y = f(x), anything in x and y
 *   polar      rings and rays with angles in π                           r = f(θ), spirals, roses
 *   complex    the complex plane: Re, Im, the unit circle                 z → z², Julia sets, roots
 *   triangular three families of lines at 60°                             hexagonal and three-way symmetry
 *   parabolic  two families of crossing parabolas                         conics, reflections, z²
 *   field      small arrows of a flow (fx, fy)                            differential equations
 *   sphere     meridians and parallels (3D)                               curves on a ball
 *
 * In 3D the plane ones become the floor, with the upright axis marked.
 * Pure geometry: both renderers (three.js and the Circle Lab canvas) draw the same lists.
 */
import { tryCompile } from '../math/parser.js';

export const COORDS = { off: 'Off', cartesian: 'Graph paper (x, y)', polar: 'Polar (r, θ)', complex: 'Complex plane', triangular: 'Triangular (60°)', parabolic: 'Parabolic', field: 'Direction field', sphere: 'Sphere (3D)' };
/** strength 0 … 1; step 0 = automatic; floor and size (3D): height of the floor and half its width, 0 size = from the view. */
export const COORDS_DEFAULTS = { type: 'off', strength: 0.6, labels: true, step: 0, fx: '', fy: '', names: '', floor: null, size: 0 };

const TAU = Math.PI * 2;
export function niceStep(span, target = 8) {
  const raw = span / target, mag = Math.pow(10, Math.floor(Math.log10(raw))), n = raw / mag;
  return (n < 1.5 ? 1 : n < 3.5 ? 2 : n < 7.5 ? 5 : 10) * mag;
}
const num = (v) => (Math.abs(v) < 1e-9 ? '0' : String(Number(v.toFixed(3)))).replace('-', '−');
const PI_LABELS = ['0', 'π/6', 'π/3', 'π/2', '2π/3', '5π/6', 'π', '7π/6', '4π/3', '3π/2', '5π/3', '11π/6'];

/**
 * Lines of a plane coordinate system over the rectangle `box`.
 * @param {string} type
 * @param {{x0:number,x1:number,y0:number,y1:number}} box what the frame shows
 * @param {object} [o] COORDS_DEFAULTS; `safe` = the rectangle labels have to stay in
 * @returns {{minor:number[], major:number[], axes:number[], labels:{text:string,x:number,y:number}[], step:number}}
 *          segments as x0, y0, x1, y1 …
 */
export function planeCoords(type, box, o = {}) {
  const { x0, x1, y0, y1 } = box, safe = o.safe || box;
  const step = o.step > 0 ? o.step : niceStep(Math.min(x1 - x0, y1 - y0), 6);
  const out = { minor: [], major: [], axes: [], labels: [], step };
  const put = (arr, ...p) => { if (arr.length < 160000) arr.push(...p); };
  const far = Math.max(...[[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map(([x, y]) => Math.hypot(x, y)));
  const near = Math.hypot(Math.max(x0, -x1, 0), Math.max(y0, -y1, 0)); // the origin may be outside the frame
  const inside = (x, y) => x > safe.x0 && x < safe.x1 && y > safe.y0 && y < safe.y1;
  const label = (text, x, y) => { if (o.labels !== false && inside(x, y)) out.labels.push({ text, x, y }); };
  const each = (lo, hi, s, fn) => { const a = Math.ceil(lo / s - 1e-9), b = Math.floor(hi / s + 1e-9); if (b - a < 2000) for (let i = a; i <= b; i++) fn(i * s, i); };
  const circle = (arr, r) => { const n = 180; for (let i = 0; i < n; i++) { const a = (i / n) * TAU, b = ((i + 1) / n) * TAU; put(arr, r * Math.cos(a), r * Math.sin(a), r * Math.cos(b), r * Math.sin(b)); } };
  const axes = (names = ['', '']) => {
    if (o.names) names = String(o.names).split(',').map((s) => s.trim()); // e.g. 'w, v'
    const tick = step * 0.09;
    put(out.axes, x0, 0, x1, 0, 0, y0, 0, y1);
    each(x0, x1, step, (x) => put(out.axes, x, -tick, x, tick));
    each(y0, y1, step, (y) => put(out.axes, -tick, y, tick, y));
    const im = type === 'complex';
    each(x0, x1, step, (x, i) => { if (i) label(num(x), x, 0); });
    each(y0, y1, step, (y, i) => { if (i) label(im ? `${Math.abs(y - 1) < 1e-9 ? '' : Math.abs(y + 1) < 1e-9 ? '−' : num(y)}i` : num(y), 0, y); });
    if (names[0]) label(names[0], safe.x1 - step * 0.55, step * 0.35);
    if (names[1]) label(names[1], step * 0.1, safe.y1 - step * 0.3);
  };
  if (type === 'cartesian' || type === 'complex') {
    each(x0, x1, step / 5, (x, i) => put(i % 5 ? out.minor : out.major, x, y0, x, y1));
    each(y0, y1, step / 5, (y, i) => put(i % 5 ? out.minor : out.major, x0, y, x1, y));
    if (type === 'complex') circle(out.axes, 1);
    axes(type === 'complex' ? ['Re', 'Im'] : ['x', 'y']);
  } else if (type === 'polar') {
    each(Math.max(near, step / 2), far, step / 2, (r, i) => circle(i % 2 ? out.minor : out.major, r));
    for (let k = 0; k < 24; k++) { const a = (k / 24) * TAU; put(k % 6 === 0 ? out.axes : k % 2 ? out.minor : out.major, (k % 2 ? step : 0) * Math.cos(a), (k % 2 ? step : 0) * Math.sin(a), far * Math.cos(a), far * Math.sin(a)); }
    each(step, far, step, (r) => label(num(r), r, 0));
    const R = Math.min(safe.x1, -safe.x0) * 0.93;
    if (R > step) PI_LABELS.forEach((t, k) => { if (k % 3) label(t, R * Math.cos((k / 12) * TAU), R * Math.sin((k / 12) * TAU)); });
  } else if (type === 'triangular') {
    for (const a of [0, TAU / 6, TAU / 3]) {
      const c = Math.cos(a), s = Math.sin(a), h = (step * Math.sqrt(3)) / 2;
      each(-far, far, h / 2, (d, i) => put(i === 0 ? out.axes : i % 2 ? out.minor : out.major, -s * d - c * far, c * d - s * far, -s * d + c * far, c * d + s * far));
    }
  } else if (type === 'parabolic') {
    // x = (u² − v²)/2, y = uv: curves of constant u and of constant v
    const top = Math.sqrt(2 * far), ds = Math.sqrt(step) / 2;
    each(0, top, ds, (u, i) => {
      const n = 120, arr = i === 0 ? out.axes : i % 2 ? out.minor : out.major;
      for (let k = 0; k < n; k++) {
        const v = -top + (2 * top * k) / n, w = -top + (2 * top * (k + 1)) / n;
        put(arr, (u * u - v * v) / 2, u * v, (u * u - w * w) / 2, u * w);
        put(arr, (v * v - u * u) / 2, u * v, (w * w - u * u) / 2, u * w);
      }
    });
  } else if (type === 'field') {
    const f = tryCompile(o.fx || '-y', ['x', 'y', 'z', 's', 't', 'a', 'b', 'c', 'd']).fn, g = tryCompile(o.fy || 'x', ['x', 'y', 'z', 's', 't', 'a', 'b', 'c', 'd']).fn;
    const cell = Math.min(x1 - x0, y1 - y0) / 15, len = cell * 0.32;
    each(x0, x1, cell, (x) => each(y0, y1, cell, (y) => {
      const at = { x, y, z: 0, s: 0, t: 0, a: 1, b: 1, c: 1, d: 1, ...(o.params || {}) };
      const u = f(at), v = g(at), m = Math.hypot(u, v);
      if (!(m > 1e-9) || !Number.isFinite(m)) return;
      const c = (u / m) * len, s = (v / m) * len, ex = x + c, ey = y + s;
      put(out.major, x - c, y - s, ex, ey);
      put(out.major, ex, ey, ex - 0.55 * c + 0.35 * s, ey - 0.55 * s - 0.35 * c, ex, ey, ex - 0.55 * c - 0.35 * s, ey - 0.55 * s + 0.35 * c);
    }));
    axes(['x', 'y']);
  }
  return out;
}

/** The same in space: x0, y0, z0, x1, y1, z1 …; a floor at height `floor`, `size` to each side, and the upright axis up to `top`. */
export function spaceCoords(type, { size, floor, top, mx = 0, my = 0 }, o = {}) {
  const box = { x0: mx - size, x1: mx + size, y0: my - size, y1: my + size }; // (mx, my): the middle of the floor
  const res = { minor: [], major: [], axes: [], labels: [] };
  if (type === 'sphere') {
    const R = size, y0 = (floor + top) / 2, n = 96;
    const at = (la, lo) => [R * Math.cos(la) * Math.cos(lo), y0 + R * Math.sin(la), R * Math.cos(la) * Math.sin(lo)];
    for (let k = 0; k < 12; k++) for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (i / n) * Math.PI, b = -Math.PI / 2 + ((i + 1) / n) * Math.PI, lo = (k / 12) * TAU; (k % 3 ? res.minor : res.major).push(...at(a, lo), ...at(b, lo)); }
    for (let k = 1; k < 9; k++) for (let i = 0; i < n; i++) { const la = -Math.PI / 2 + (k / 9) * Math.PI; res.minor.push(...at(la, (i / n) * TAU), ...at(la, ((i + 1) / n) * TAU)); }
    for (let i = 0; i < n; i++) res.axes.push(...at(0, (i / n) * TAU), ...at(0, ((i + 1) / n) * TAU));
    return res;
  }
  const p = planeCoords(type, box, { ...o, step: o.step > 0 ? o.step : niceStep(size * 2, 6) });
  const round = type === 'polar' ? size : Infinity; // a polar floor is a disc
  for (const k of ['minor', 'major', 'axes']) for (let i = 0; i < p[k].length; i += 4) {
    let [a, b, c, d] = p[k].slice(i, i + 4);
    if (Math.max(Math.abs(a - mx), Math.abs(b - my)) > size * 1.0001 && Math.max(Math.abs(c - mx), Math.abs(d - my)) > size * 1.0001) continue;
    const m1 = Math.hypot(a, b), m2 = Math.hypot(c, d);
    if (m1 > round * 1.0001 && m2 > round * 1.0001) continue;
    if (m2 > round) { c *= round / m2; d *= round / m2; }
    if (m1 > round) { a *= round / m1; b *= round / m1; }
    res[k].push(a, floor, -b, c, floor, -d);
  }
  const tick = p.step * 0.09;
  res.axes.push(0, floor, 0, 0, top, 0);
  for (let y = Math.ceil(floor / p.step) * p.step; y <= top + 1e-9; y += p.step) {
    res.axes.push(-tick, y, 0, tick, y, 0, 0, y, -tick, 0, y, tick);
    if (o.labels !== false && Math.abs(y - floor) > p.step * 0.3) res.labels.push({ text: num(y), x: 0, y, z: 0 });
  }
  return res;
}

/**
 * Flows and maps are drawn scaled and shifted (layer.sim): picture = (value − centre) · scale.
 * The background shows the formula's own values, so it goes through the same change.
 */
export function placementOf(layer) {
  const s = layer && (layer.type === 'ode' || layer.type === 'map') ? layer.sim : null;
  if (!s) return { scale: 1, cx: 0, cy: 0, cz: 0, up: 'y' };
  return { scale: +s.scale || 1, cx: +s.cx || 0, cy: +s.cy || 0, cz: +s.cz || 0, up: s.up === 'z' ? 'z' : 'y' };
}
