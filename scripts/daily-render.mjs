#!/usr/bin/env node
/**
 * Daily videos: picks three built-in presets for a date and renders them to MP4 with the app
 * itself (headless Chromium draws the frames, ffmpeg on the local server encodes H.264 + AAC).
 *
 *   node scripts/daily-render.mjs                 today (UTC date), 3 videos
 *   node scripts/daily-render.mjs 2026-12-12      that date
 *   node scripts/daily-render.mjs --dry           only print the picks
 *   --file x.json --out dir                        render the presets of any file (try-outs, not in the history)
 *   --shelves                                      ignore the day's new presets, pick from the shelves
 *
 * When presets-src/daily/<date>.json exists (the day's brand-new presets, see presets-src/daily.js),
 * those are rendered. Otherwise:
 *   --count 3  --fps 30  --size 1080x1920
 *
 * The three slots of a day lean on formulas that look good and sound good:
 *   1. a sound showcase   melodic curves, layered shows, cinematic formulas, sound shapes
 *   2. the MathWaves series, in order (A1 … C6), then the other picks of the channel brief style
 *   3. something hypnotic  satisfying loops, fractals, harmonograph, spirograph, psychedelic
 * daily-renders/history.json remembers what was rendered: nothing repeats until a slot's
 * shelves run dry, then the oldest come back as remixes (new subject, colours and instrument).
 *
 * Output: daily-renders/<date>/<n> <title>.mp4 (+ a .txt with the YouTube title, description
 * and tags). The MP4s are not committed (.gitignore); history.json is.
 */
import { spawn } from 'node:child_process';
import { readFile, writeFile, mkdir, readdir, rename, rm, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { remix, rng } from '../src/daily/remix.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flag = (name, def) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : def; };
const DRY = args.includes('--dry');
const DATE = args.find((a) => /^\d{4}-\d{2}-\d{2}$/.test(a)) || new Date().toISOString().slice(0, 10);
const COUNT = +flag('count', 3);
const FPS = +flag('fps', 30);
const [W, H] = flag('size', '1080x1920').split('x').map(Number);
const PORT = +flag('port', 5231);
const FILE = flag('file'); // a try-out file: rendered to --out, never recorded
const OUT = FILE ? resolve(flag('out', join(ROOT, 'daily-renders', 'try'))) : join(ROOT, 'daily-renders', DATE);
const HISTORY = join(ROOT, 'daily-renders', 'history.json');

const SLOTS = [
  { label: 'Sound showcase', shelves: ['sound-showcase', 'sound-curves', 'sound-layers', 'formulas-cinematic', 'sound-shapes'] },
  { label: 'MathWaves series', shelves: ['mathwaves'], inOrder: true, then: ['sound-graph', 'sound-quiz', 'sound-waves', 'music-theory'] },
  { label: 'Hypnotic', shelves: ['mood-satisfying', 'fractals', 'math-harmonograph', 'math-spirograph', 'mood-psychedelic', 'math-machines'] },
];

async function shelf(id) {
  const j = JSON.parse(await readFile(join(ROOT, 'presets', 'shelves', `${id}.json`), 'utf8'));
  return (Array.isArray(j) ? j : j.presets || []).map((p) => ({ preset: p, shelf: id, source: p.name }));
}

/** The picks of a date: [{slot, source, shelf, preset, remixed}]. */
async function plan(date, history) {
  const done = new Set(history.map((h) => h.source));
  const picks = [];
  for (let i = 0; i < Math.min(COUNT, 5); i++) {
    const slot = SLOTS[i % SLOTS.length], r = rng(`${date}:${i}`);
    const pool = (await Promise.all(slot.shelves.map(shelf))).flat().filter((c) => c.preset.transport?.duration <= 75);
    const taken = new Set(picks.map((p) => p.source));
    let fresh = pool.filter((c) => !done.has(c.source) && !taken.has(c.source));
    if (!fresh.length && slot.then) fresh = (await Promise.all(slot.then.map(shelf))).flat().filter((c) => !done.has(c.source) && !taken.has(c.source) && c.preset.transport?.duration <= 75);
    if (fresh.length) {
      const c = slot.inOrder ? fresh[0] : r.pick(fresh);
      picks.push({ slot: slot.label, ...c, remixed: false });
      continue;
    }
    // everything was rendered once: the one rendered longest ago comes back as a remix
    const last = new Map(history.map((h) => [h.source, h.date]));
    const base = pool.filter((c) => !taken.has(c.source)).sort((a, b) => String(last.get(a.source)).localeCompare(String(last.get(b.source))));
    const c = base[0] || pool[0];
    const { preset, subject } = remix(c.preset, `${date}:${i}`, { shelf: c.shelf });
    picks.push({ slot: slot.label, source: c.source, shelf: c.shelf, preset, remixed: true, subject });
  }
  return picks;
}

const fileSafe = (s) => String(s).replace(/[\\/:*?"<>|#]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);

async function waitForServer(url, tries = 60) {
  for (let i = 0; i < tries; i++) {
    try { const r = await fetch(url); if (r.ok) return; } catch { /* not up yet */ }
    await new Promise((ok) => setTimeout(ok, 500));
  }
  throw new Error(`the local server did not start on ${url}`);
}

async function main() {
  const history = existsSync(HISTORY) ? JSON.parse(await readFile(HISTORY, 'utf8')) : [];
  // the day's own new presets (presets-src/daily/<date>.json) when there are any, else picks from the shelves
  const dayFile = FILE ? resolve(FILE) : join(ROOT, 'presets-src', 'daily', `${DATE}.json`);
  const picks = existsSync(dayFile) && !args.includes('--shelves')
    ? JSON.parse(await readFile(dayFile, 'utf8')).map((preset) => ({ slot: 'New today', source: preset.name, shelf: 'daily', preset, remixed: false }))
    : await plan(DATE, history.filter((h) => h.date !== DATE));
  console.log(`Daily videos for ${DATE}:`);
  picks.forEach((p, i) => console.log(`  ${i + 1}. [${p.slot}] ${p.preset.name}${p.remixed ? ` (remix of ${p.source})` : ''} · ${p.preset.transport?.duration}s`));
  if (DRY) return;

  await mkdir(OUT, { recursive: true });
  const server = spawn(process.execPath, [join(ROOT, 'scripts', 'serve.mjs'), String(PORT)], { cwd: ROOT, stdio: 'ignore' });
  const require = createRequire(import.meta.url);
  let chromium;
  try { ({ chromium } = require('playwright')); } catch { ({ chromium } = createRequire('/opt/node-tools/')('playwright')); }
  let browser;
  const made = [];
  try {
    await waitForServer(`http://localhost:${PORT}/api/health`);
    const before = new Set(existsSync(join(ROOT, 'exports')) ? await readdir(join(ROOT, 'exports')) : []);
    browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    page.on('pageerror', (e) => console.error('page error:', e.message));
    await page.goto(`http://localhost:${PORT}/?render`);
    await page.waitForFunction(() => window.mmv, null, { timeout: 30000 });
    const t0 = Date.now();
    const names = await page.evaluate(async ({ picks, fps, w, h }) => {
      const m = window.mmv;
      m.set('record.engine', 'ffmpeg');
      m.set('record.fps', fps);
      m.set('record.resolution', h >= 1900 ? '1080p' : h >= 1270 ? '720p' : '480p');
      m.set('record.quality', 'high');
      m.set('record.batchVideosOnly', false);
      return m.renderVideos(picks.map((p) => ({ name: p.preset.name, preset: p.preset })));
    }, { picks, fps: FPS, w: W, h: H });
    console.log(`rendered ${names.length} in ${Math.round((Date.now() - t0) / 1000)} s`);
    // the batch folder the server wrote: move its files into daily-renders/<date>/
    const now = (await readdir(join(ROOT, 'exports'))).filter((d) => !before.has(d) && !d.endsWith('.zip'));
    for (const d of now) {
      const dir = join(ROOT, 'exports', d);
      if (!(await stat(dir)).isDirectory()) continue;
      for (const f of await readdir(dir)) {
        if (!/\.(mp4|txt)$/.test(f) || /^YouTube titles/.test(f)) continue;
        await rename(join(dir, f), join(OUT, fileSafe(f.replace(/\.(mp4|txt)$/, '')) + f.match(/\.(mp4|txt)$/)[0]));
        if (f.endsWith('.mp4')) made.push(join(OUT, fileSafe(f.replace(/\.mp4$/, '')) + '.mp4'));
      }
      await rm(dir, { recursive: true, force: true });
      await rm(`${dir}.zip`, { force: true });
    }
    // detailed scenes (fractals) can come out at 150 MB+: bring anything over 45 MB down to a Shorts-friendly bitrate
    for (const f of made) {
      if ((await stat(f)).size <= 45 * 1024 ** 2) continue;
      const tmp = f.replace(/\.mp4$/, '.small.mp4');
      await new Promise((ok, fail) => {
        const p = spawn('ffmpeg', ['-v', 'error', '-y', '-i', f, '-c:v', 'libx264', '-preset', 'medium', '-crf', '21', '-maxrate', '12M', '-bufsize', '24M', '-pix_fmt', 'yuv420p', '-c:a', 'copy', '-movflags', '+faststart', tmp], { stdio: 'inherit' });
        p.on('close', (code) => (code === 0 ? ok() : fail(new Error(`ffmpeg re-encode exited with ${code}`))));
      });
      await rename(tmp, f);
      console.log(`re-encoded ${f}: ${Math.round((await stat(f)).size / 1024 ** 2)} MB`);
    }
    const failed = picks.filter((p) => !names.includes(p.preset.name));
    if (failed.length) console.log(`FAILED: ${failed.map((p) => p.preset.name).join(', ')}`);
    const rendered = picks.filter((p) => names.includes(p.preset.name));
    const next = [...history.filter((h) => h.date !== DATE), ...rendered.map((p) => ({ date: DATE, source: p.source, name: p.preset.name, slot: p.slot, remixed: p.remixed }))];
    if (!FILE) await writeFile(HISTORY, `${JSON.stringify(next, null, 1)}\n`);
  } finally {
    await browser?.close();
    server.kill();
  }
  console.log('Files:');
  for (const f of made) console.log(`  ${f}`);
  if (made.length < picks.length) process.exitCode = 1;
}

main().catch((e) => { console.error(e); process.exit(1); });
