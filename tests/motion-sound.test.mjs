import test from 'node:test';
import assert from 'node:assert/strict';
import { motionProfile, motionAt, applyMotion, MOTION_DEFAULTS } from '../src/audio/motion.js';
import { createLayer, normalize } from '../src/state.js';

const ellipse = (u) => ({ x: 3 * Math.cos(2 * Math.PI * u), y: Math.sin(2 * Math.PI * u), z: 0 });
const audio = { scale: 'continuous', root: 0 };

test('motion sound is off by default and older presets get the defaults', () => {
  assert.equal(createLayer().motion.on, false);
  const s = normalize({ layers: [{ type: 'function', exprs: { y: 'x' }, motion: { on: true } }] });
  assert.equal(s.layers[0].motion.on, true);
  assert.equal(s.layers[0].motion.pan, MOTION_DEFAULTS.pan);
  assert.equal(s.audio.trip.amount, 0);
});

test('the pen is fast on the flat side of an ellipse and turns hard at its ends', () => {
  const p = motionProfile(ellipse, 30);
  const top = motionAt(ellipse, 0.25, p), end = motionAt(ellipse, 0.5, p);
  assert.ok(top.speed > 0.9 && end.speed < 0.1);
  assert.ok(end.turn > 0.9 && top.turn < 0.1);
  assert.ok(end.x < -0.95 && Math.abs(top.x) < 0.01);
});

test('every top, bottom and side is a spark; small wiggles and maps are not', () => {
  const p = motionProfile(ellipse, 30);
  assert.deepEqual(p.sparks.map((s) => Math.round(s.u * 100) / 100), [0.25, 0.5, 0.75]);
  assert.equal(motionProfile((u) => ({ x: u, y: 0.001 * Math.sin(200 * u), z: 0 }), 30).sparks.length, 0);
  assert.equal(motionProfile(ellipse, 30, { jumps: true }).sparks.length, 0);
  const busy = motionProfile((u) => ({ x: u, y: Math.sin(600 * u), z: 0 }), 30, { gap: 0.5 }).sparks;
  for (let i = 1; i < busy.length; i++) assert.ok((busy[i].u - busy[i - 1].u) * 30 >= 0.5);
});

test('the frame follows the motion: brighter and louder when fast, placed left and right, finite always', () => {
  const l = createLayer({ motion: { on: true } });
  const p = motionProfile(ellipse, 30);
  const at = (u) => applyMotion({ midi: 50, gain: 0.5, pan: 0 }, l, motionAt(ellipse, u, p), p, u, u * 30, audio, () => 50);
  assert.ok(at(0.25).cutoff > 1.5 * at(0.5).cutoff);
  assert.ok(at(0.25).gain > at(0.5).gain);
  assert.ok(at(0.5).pan < -0.7 && at(0.999).pan > 0.7);
  assert.equal(at(0.3).spark.n, 1);
  for (let u = 0; u <= 1; u += 0.01) { const f = at(u); for (const k of ['gain', 'pan', 'bend', 'cutoff', 'reson']) assert.ok(Number.isFinite(f[k])); assert.ok(Math.abs(f.bend) < 1); }
  const still = motionProfile(() => ({ x: 1, y: NaN, z: 0 }), 30);
  assert.ok(Number.isFinite(motionAt(() => ({ x: 1, y: NaN, z: 0 }), 0.5, still).speed));
});
