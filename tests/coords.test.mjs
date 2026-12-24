import test from 'node:test';
import assert from 'node:assert/strict';
import { COORDS, planeCoords, spaceCoords, placementOf } from '../src/render/coords.js';
import { normalize } from '../src/state.js';

const box = { x0: -2, x1: 2, y0: -3.5, y1: 3.5 };

test('off by default; every system gives finite lines in the plane and in space', () => {
  assert.equal(normalize({}).visual.coords.type, 'off');
  for (const type of Object.keys(COORDS)) {
    if (type === 'off') continue;
    const s = spaceCoords(type, { size: 3, floor: -2, top: 2 });
    for (const k of ['minor', 'major', 'axes']) { assert.equal(s[k].length % 6, 0); assert.ok(s[k].every(Number.isFinite), type); }
    assert.ok(s.axes.length > 0);
    if (type === 'sphere') continue;
    const p = planeCoords(type, box);
    for (const k of ['minor', 'major', 'axes']) { assert.equal(p[k].length % 4, 0); assert.ok(p[k].every(Number.isFinite), type); }
    assert.ok(p.minor.length + p.major.length > 40, type);
  }
});

test('labels tell the truth and stay in the safe area', () => {
  const p = planeCoords('cartesian', box, { step: 1, safe: { x0: -1.5, x1: 1.5, y0: -3, y1: 3 } });
  const one = p.labels.find((l) => l.text === '1' && l.y === 0);
  assert.equal(one.x, 1);
  assert.ok(p.labels.every((l) => Math.abs(l.x) < 1.5 && Math.abs(l.y) < 3));
  assert.ok(planeCoords('complex', box, { step: 1 }).labels.some((l) => l.text === 'i' && l.y === 1));
  assert.equal(planeCoords('polar', box, { labels: false }).labels.length, 0);
});

test('the direction field points along the flow', () => {
  const p = planeCoords('field', box, { fx: '1', fy: '0' });
  assert.ok(p.major[2] > p.major[0] && Math.abs(p.major[3] - p.major[1]) < 1e-12);
});

test('a polar floor is a disc', () => {
  const s = spaceCoords('polar', { size: 2, floor: 0, top: 1 });
  for (const k of ['minor', 'major']) for (let i = 0; i < s[k].length; i += 3) assert.ok(Math.hypot(s[k][i], s[k][i + 2]) < 2.001);
});

test('the background goes through the same scale and shift as a flow', () => {
  assert.deepEqual(placementOf({ type: 'ode', sim: { scale: 2, cx: 1, cy: 3, up: 'z' } }), { scale: 2, cx: 1, cy: 3, cz: 0, up: 'z' });
  assert.equal(placementOf({ type: 'polar', sim: { scale: 2 } }).scale, 1);
});
