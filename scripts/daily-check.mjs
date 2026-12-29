#!/usr/bin/env node
/**
 * Check a day of new presets before it is rendered:
 *
 *   node scripts/daily-check.mjs 2026-12-12            checks presets-src/daily/2026-12-12.json
 *   node scripts/daily-check.mjs 2026-12-12 --stills   also renders three stills per preset
 *                                                       (daily-renders/<date>/stills/*.png), six from 2026-12-28 on
 *
 * Fails (exit code 1) when a preset does not pass the app's own check (validate.js), a
 * formula does not compile, a name is taken or lacks the date, the video is not 9:16, or a
 * formula is already used by another preset in the library (same expression, spaces aside).
 * Prints every formula the library already has with `--used` (to pick something new).
 */
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { validateState } from '../src/validate.js';
import { normalize, LAYER_TYPES, GLOBAL_VARS } from '../src/state.js';
import { tryCompile } from '../src/math/parser.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const DATE = args.find((a) => /^\d{4}-\d{2}-\d{2}$/.test(a)) || new Date().toISOString().slice(0, 10);
const norm = (e) => String(e ?? '').replace(/\s+/g, '').toLowerCase();

/** Every built-in preset except the ones of this day. */
async function library() {
  const idx = JSON.parse(await readFile(join(ROOT, 'presets', 'index.json'), 'utf8'));
  const ids = (idx.shelves || idx).map((s) => s.id || s[0]).filter(Boolean);
  const out = [];
  for (const id of ids) {
    const f = join(ROOT, 'presets', 'shelves', `${id}.json`);
    if (!existsSync(f)) continue;
    const j = JSON.parse(await readFile(f, 'utf8'));
    for (const p of Array.isArray(j) ? j : j.presets || []) if (p.$date !== DATE) out.push(p);
  }
  return out;
}

/** The formulas of a preset: layer expressions and formula-type scene settings. */
function formulas(p) {
  const out = [];
  for (const l of p.layers || []) for (const [k, v] of Object.entries(l.exprs || {})) if (v && !/^(-?[\d.]+|[a-z])$/.test(norm(v))) out.push(`${k}=${norm(v)}`);
  for (const cfg of [p.circle, ...(p.circle?.layers || []).map((x) => x.cfg)].filter(Boolean)) {
    for (const [rule, lab] of Object.entries(cfg.lab || {})) for (const [k, v] of Object.entries(lab || {})) if (typeof v === 'string' && /[a-z]\(|\^|\*/.test(v)) out.push(`${rule}.${k}=${norm(v)}`);
  }
  return out;
}

async function main() {
  const lib = await library();
  if (args.includes('--used')) {
    const all = new Set(lib.flatMap(formulas));
    for (const f of [...all].sort()) console.log(f);
    return;
  }
  const file = join(ROOT, 'presets-src', 'daily', `${DATE}.json`);
  const day = JSON.parse(await readFile(file, 'utf8'));
  const used = new Map();
  for (const p of lib) for (const f of formulas(p)) if (!used.has(f)) used.set(f, p.name);
  const names = new Set(lib.map((p) => p.name));
  let bad = 0;
  const fail = (p, msg) => { bad++; console.log(`  ✖ ${msg}`); };
  for (const p of day) {
    console.log(`${p.name}  [${p.mode || '2d'} · ${p.transport?.duration}s]`);
    if (names.has(p.name)) fail(p, 'a preset with this name already exists');
    if (!p.name?.endsWith(` · ${DATE}`)) fail(p, `the name should end with " · ${DATE}"`);
    if ((p.visual?.aspect || '') !== '9:16') fail(p, 'visual.aspect must be 9:16');
    if (!p.hook?.text) fail(p, 'no hook line (hook.text)');
    if (DATE >= '2026-12-24') { // the owner's rule from that day on: the movement makes the sound (AGENT_GUIDE section 12)
      if (!(p.audio?.trip?.amount > 0)) fail(p, 'audio.trip.amount is 0: the sound has to be psychedelic');
      const loud = (p.layers || []).filter((l) => (l.volume ?? 0.6) > 0.01 && !l.mute);
      if (p.audio?.trip?.amount > 0.5 || p.audio?.delay?.feedback > 0.45) fail(p, 'the sound is too busy: trip.amount at most 0.5, delay.feedback at most 0.45');
      if (p.mode !== 'circle' && loud.length > 2) fail(p, 'more than two audible layers: too busy');
      const co = p.mode === 'circle' ? p.circle?.look?.coords : p.visual?.coords;
      const plane = p.mode === 'circle' && p.circle?.rule === 'fractal'; // the picture itself is the complex plane and fills the frame
      if (!plane && (!co?.type || co.type === 'off')) if (DATE < VARIETY || !MATH_BACKDROPS.has(p.visual?.backdrop)) fail(p, 'no coordinate background (visual.coords, or circle.look.coords)');
      if (DATE < VARIETY && p.mode !== 'circle' && (p.visual?.backdrop ?? 'solid') !== 'solid') fail(p, 'visual.backdrop must be solid behind the coordinates');
      if (p.mode !== 'circle') for (const l of p.layers || []) if ((l.volume ?? 0.6) > 0.01 && !l.mute && !l.motion?.on) fail(p, `layer “${l.name}”: motion.on is off, the sound has to follow the movement`);
    }
    if (!p.youtube?.title || !p.youtube?.description || !p.youtube?.tags) fail(p, 'youtube title, description and tags are all needed');
    if (/[؀-ۿ]/.test(JSON.stringify(p))) fail(p, 'Persian text found: app content stays in English');
    for (const x of validateState(p).problems) if (x.level !== 'info') fail(p, `${x.path}: ${x.message}`); else console.log(`  ℹ ${x.message}`);
    for (const l of normalize(p).layers) {
      const t = LAYER_TYPES[l.type];
      for (const [k] of t.fields) {
        const c = tryCompile(l.exprs[k], k === 'path' ? ['x', ...GLOBAL_VARS] : [...t.vars, ...GLOBAL_VARS]);
        if (!c.ok) fail(p, `layer "${l.name}" ${k}: ${c.error}`);
      }
    }
    for (const f of formulas(p)) if (used.has(f)) fail(p, `formula already used by "${used.get(f)}": ${f}`);
    console.log(`  formulas: ${formulas(p).join('  |  ') || '(scene settings only)'}`);
  }
  if (DATE >= VARIETY) for (const m of variety(day, lib)) { bad++; console.log(`  ✖ ${m}`); }
  if (args.includes('--stills') && !bad) await stills(day);
  console.log(bad ? `${bad} problem(s)` : 'all good');
  process.exitCode = bad ? 1 : 0;
}

/** From this day on (the owner's request): every video is its own little film, nothing on repeat (AGENT_GUIDE section 12). */
const VARIETY = '2026-12-28';
const MATH_BACKDROPS = new Set(['blueprint', 'hex', 'topo', 'rings', 'horizon']); // these can stand in for visual.coords

/** What repeats within the day, or from the days just before: titles, lengths, camera, backdrop, drawing style. */
function variety(day, lib) {
  // a Circle Lab scene or fractal paints its own picture: the scene itself counts as its look
  const out = [], lab = (p) => p.mode === 'circle' && `scene ${p.circle?.rule}`, look = (p) => ({ backdrop: lab(p) || p.visual?.backdrop || 'solid', style: lab(p) || p.visual?.fx?.style || 'off', ending: p.camera?.ending || 'auto' });
  const title = (p) => p.youtube?.title || '', first = (s) => s.toLowerCase().split(/\s+/).slice(0, 2).join(' ');
  if (day.filter((p) => /\?\s*$/.test(title(p))).length > 1) out.push('titles: at most one of the day may be a question');
  const dates = [...new Set(lib.map((p) => p.$date).filter((d) => d && d < DATE))].sort();
  const near = (n) => lib.filter((p) => dates.slice(-n).includes(p.$date));
  const openers = new Set(near(7).map((p) => first(title(p))));
  day.forEach((p, i) => {
    const n = p.name, D = p.transport?.duration, L = look(p), tracks = p.keyframes?.tracks || {}, moving = Object.keys(tracks).filter((k) => new Set(tracks[k].map((x) => JSON.stringify(x.value))).size > 1);
    if (!(D >= 20 && D <= 60)) out.push(`${n}: ${D} s, the length should be 20 … 60 s`);
    if (openers.has(first(title(p)))) out.push(`${n}: a title of the last 7 days starts with the same words, “${first(title(p))}”`);
    if (moving.length < 3 || !moving.some((k) => k.startsWith('camera.')) || !moving.some((k) => !k.startsWith('camera.'))) out.push(`${n}: keyframes need at least 3 moving tracks, the camera and something else (has ${moving.join(', ') || 'none'})`);
    if (near(2).some((q) => look(q).backdrop === L.backdrop && L.backdrop !== 'solid')) out.push(`${n}: the backdrop “${L.backdrop}” was used in the last 2 days`);
    if (near(4).some((q) => look(q).backdrop === L.backdrop && look(q).style === L.style)) out.push(`${n}: the pair “${L.backdrop} + ${L.style}” was used in the last 4 days`);
    for (const q of day.slice(0, i)) {
      const M = look(q);
      if (M.backdrop === L.backdrop) out.push(`${n}: same backdrop as “${q.name}” (${L.backdrop})`);
      if (M.style === L.style) out.push(`${n}: same drawing style as “${q.name}” (${L.style})`);
      if (M.ending === L.ending) out.push(`${n}: same final shot as “${q.name}” (${L.ending})`);
      if (Math.abs(q.transport?.duration - D) < 4) out.push(`${n}: nearly the same length as “${q.name}”`);
      if (first(title(q)) === first(title(p))) out.push(`${n}: its title starts like that of “${q.name}”`);
    }
  });
  return out;
}

/** Three (later six) stills per preset through the export pipeline (mmv.renderStill), to look at before rendering. */
async function stills(day) {
  const PORT = 5232, out = join(ROOT, 'daily-renders', DATE, 'stills');
  await mkdir(out, { recursive: true });
  const server = spawn(process.execPath, [join(ROOT, 'scripts', 'serve.mjs'), String(PORT)], { cwd: ROOT, stdio: 'ignore' });
  let chromium;
  try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch { ({ chromium } = createRequire('/opt/node-tools/')('playwright')); }
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    for (let i = 0; i < 60; i++) { try { if ((await fetch(`http://localhost:${PORT}/`)).ok) break; } catch { /* starting */ } await new Promise((ok) => setTimeout(ok, 500)); }
    // one page per preset, all at once: each draws its own stills
    await Promise.all(day.map(async (p, i) => {
      const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
      page.on('pageerror', (e) => console.log(`  page error (${p.name}):`, e.message));
      await page.goto(`http://localhost:${PORT}/`);
      await page.waitForFunction(() => window.mmv, null, { timeout: 60000 });
      const shots = await page.evaluate(async ({ p, at }) => {
        const m = window.mmv; m.load(p);
        const D = m.get('transport.duration');
        return at.map((k) => m.renderStill(D * k, { width: 540, height: 960, lead: 1 }));
      }, { p, at: DATE >= VARIETY ? [0.05, 0.2, 0.38, 0.55, 0.71, 0.97] : [0.2, 0.55, 0.95] });
      for (const [j, s] of shots.entries()) await writeFile(join(out, `${i + 1}-${j + 1}.png`), Buffer.from(s.split(',')[1], 'base64'));
      console.log(`  stills: ${join(out, `${i + 1}-*.png`)}`);
    }));
  } finally {
    await browser.close();
    server.kill();
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
