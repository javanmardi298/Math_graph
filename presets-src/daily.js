/**
 * Daily · New formulas: one set of brand-new presets a day, written by the daily task
 * (scripts/daily-check.mjs checks them, scripts/daily-render.mjs renders them).
 *
 * Each day is one file, presets-src/daily/<YYYY-MM-DD>.json: an array of presets (partial
 * states are fine; missing settings get the defaults). Names end with " · <date>" so the
 * library shows when each one was made. Newest day first on the shelf.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const DAILY_CATEGORY = 'Daily · New formulas';
const DIR = fileURLToPath(new URL('./daily/', import.meta.url));

/** [{ date, presets }] newest first. */
export function dailyDays() {
  return readdirSync(DIR).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort().reverse()
    .map((f) => ({ date: f.slice(0, 10), presets: JSON.parse(readFileSync(DIR + f, 'utf8')) }));
}

export const DAILY_PRESETS = dailyDays().flatMap(({ date, presets }) => presets.map((p) => ({ ...p, $category: DAILY_CATEGORY, $date: date })));
