// Caffeine model.
//
// A drink is absorbed at a steady rate over 45 minutes, then falls with a fixed half-life.
// Everything here works on real timestamps, never on "today", so nothing resets at midnight.

export const MIN = 60_000;
export const HOUR = 60 * MIN;
export const DAY = 24 * HOUR;

export const ABSORB_MS = 45 * MIN;
export const DEFAULT_THRESHOLD = 50;
const LOOKBACK_MS = 4 * DAY; // beyond this even 400mg at the slowest rate is under 1mg

// Stored values are low / normal / high sensitivity, as in earlier versions of the app.
export const HALF_LIFE = { low: 4, normal: 5.7, high: 7.5 };
export const PREGNANT_HALF_LIFE = 10;
export const PREGNANT_LIMIT = 200;

export const halfLifeFor = (s) => (s?.pregnant ? PREGNANT_HALF_LIFE : HALF_LIFE[s?.sensitivity] ?? HALF_LIFE.normal);
export const limitFor = (s) => (s?.pregnant ? Math.min(PREGNANT_LIMIT, s.dailyLimit ?? 400) : s?.dailyLimit ?? 400);

const ms = (t) => (typeof t === 'number' ? t : new Date(t).getTime());
const mgOf = (e) => Number(e.caffeine ?? e.mg) || 0;

export function doseLevel(mg, elapsed, halfLife = HALF_LIFE.normal) {
  if (elapsed <= 0) return 0;
  const absorbed = mg * Math.min(1, elapsed / ABSORB_MS);
  return absorbed * Math.pow(0.5, elapsed / (halfLife * HOUR));
}

export function levelAt(entries, at, halfLife = HALF_LIFE.normal) {
  const t = ms(at);
  let sum = 0;
  for (const e of entries) {
    const elapsed = t - ms(e.timestamp);
    if (elapsed > 0 && elapsed < LOOKBACK_MS) sum += doseLevel(mgOf(e), elapsed, halfLife);
  }
  return sum;
}

// The last moment from `from` onwards that the level is above the threshold.
// Drinks still being absorbed count, so a coffee logged this second is never "clear".
// Returns a timestamp, or null when the level stays below the threshold throughout.
export function clearAt(entries, from, threshold = DEFAULT_THRESHOLD, halfLife = HALF_LIFE.normal) {
  const start = ms(from);
  const step = 5 * MIN;
  let last = null;
  for (let t = start; t <= start + LOOKBACK_MS; t += step) {
    if (levelAt(entries, t, halfLife) > threshold) last = t;
  }
  if (last === null) return null;
  let lo = last;
  let hi = last + step;
  while (hi - lo > 1000) {
    const mid = (lo + hi) / 2;
    if (levelAt(entries, mid, halfLife) > threshold) lo = mid;
    else hi = mid;
  }
  return hi;
}

export function peakAfter(entries, from, halfLife = HALF_LIFE.normal) {
  const start = ms(from);
  let best = { at: start, mg: levelAt(entries, start, halfLife) };
  for (let t = start; t <= start + ABSORB_MS + 5 * MIN; t += MIN) {
    const mg = levelAt(entries, t, halfLife);
    if (mg > best.mg + 0.01) best = { at: t, mg };
  }
  return best;
}

// Next bedtime. For four hours after bedtime we treat "now" as bedtime, because the person is up late.
export function nextBedtime(now, sleepTime = '23:00') {
  const t = ms(now);
  const [h, m] = String(sleepTime).split(':').map(Number);
  const make = (offset) => {
    const d = new Date(t);
    d.setDate(d.getDate() + offset);
    d.setHours(h || 0, m || 0, 0, 0);
    return d.getTime();
  };
  for (const off of [-1, 0]) {
    const b = make(off);
    if (t >= b && t < b + 4 * HOUR) return { at: t, late: true };
  }
  const today = make(0);
  return { at: today > t ? today : make(1), late: false };
}

// Latest time to start a drink of `mg` and still be at or below the threshold at bedtime.
export function latestDose(entries, mg, now, bedtime, threshold = DEFAULT_THRESHOLD, halfLife = HALF_LIFE.normal) {
  const start = ms(now);
  const bed = ms(bedtime);
  const base = levelAt(entries, bed, halfLife);
  const ok = (t) => base + doseLevel(mg, bed - t, halfLife) <= threshold;
  // A drink finished within the 45 minutes before bed is not a way round the limit.
  const end = bed - ABSORB_MS;
  if (end <= start || !ok(start)) return null;
  let last = start;
  for (let t = start; t <= end; t += 5 * MIN) {
    if (!ok(t)) break;
    last = t;
  }
  return last;
}

// How long one drink stays above the threshold, in milliseconds. 0 if it never gets there.
export function timeToClear(mg, threshold = DEFAULT_THRESHOLD, halfLife = HALF_LIFE.normal) {
  const at = clearAt([{ timestamp: 0, mg }], 0, threshold, halfLife);
  return at ?? 0;
}

export function totalSince(entries, now, windowMs = DAY) {
  const t = ms(now);
  return entries.reduce((n, e) => {
    const at = ms(e.timestamp);
    return at <= t && at > t - windowMs ? n + mgOf(e) : n;
  }, 0);
}

export const dayKey = (t) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export function dailyTotals(entries, now, days) {
  const map = new Map();
  for (const e of entries) map.set(dayKey(e.timestamp), (map.get(dayKey(e.timestamp)) ?? 0) + mgOf(e));
  return Array.from({ length: days }, (_, i) => {
    const d = new Date(ms(now));
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - (days - 1 - i));
    return { key: dayKey(d), date: d, mg: map.get(dayKey(d)) ?? 0 };
  });
}
