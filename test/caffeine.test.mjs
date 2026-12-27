import test from 'node:test';
import assert from 'node:assert/strict';
import { levelAt, clearAt, latestDose, nextBedtime, timeToClear, totalSince, halfLifeFor, limitFor, dailyTotals, HOUR, MIN } from '../src/lib/caffeine.js';
import { DRINKS, getDrink, COMMON } from '../src/data/drinks.js';

const at = (s) => new Date(s).getTime();
const drink = (mg, t) => ({ caffeine: mg, timestamp: new Date(t).toISOString() });

test('a coffee logged this second is not reported as clear', () => {
  const now = at('2026-12-26T09:00:00');
  const e = [drink(126, now)];
  assert.equal(levelAt(e, now), 0);
  const c = clearAt(e, now);
  assert.ok(c > now + 6 * HOUR, 'clear time must account for the dose still being absorbed');
  for (let m = 0; m < 45; m += 5) assert.ok(clearAt(e, now + m * MIN) !== null);
});

test('caffeine does not vanish at midnight', () => {
  const e = [drink(200, '2026-12-26T21:00:00')];
  const before = levelAt(e, at('2026-12-26T23:59:00'));
  const after = levelAt(e, at('2026-12-27T00:01:00'));
  assert.ok(before > 100 && Math.abs(before - after) < 2);
  assert.ok(clearAt(e, at('2026-12-27T00:05:00')) > at('2026-12-27T05:00:00'));
});

test('clear time sits exactly on the threshold and only then', () => {
  const now = at('2026-12-26T09:00:00');
  const e = [drink(126, now), drink(80, now - 3 * HOUR)];
  const c = clearAt(e, now);
  assert.ok(Math.abs(levelAt(e, c) - 50) < 0.1);
  assert.ok(levelAt(e, c + HOUR) < 50);
});

test('small drinks that never reach the threshold are clear', () => {
  assert.equal(clearAt([drink(5, 0)], 0), null);
  assert.equal(timeToClear(28), 0);
  assert.equal(clearAt([], 0), null);
});

test('a drink timed in the future still counts towards the clear time', () => {
  assert.ok(clearAt([drink(160, 2 * HOUR)], 0) > 8 * HOUR);
});

test('latest drink time leaves the level at or under the threshold at bed', () => {
  const now = at('2026-12-26T08:00:00');
  const bed = at('2026-12-26T23:00:00');
  const t = latestDose([], 126, now, bed);
  assert.ok(levelAt([drink(126, t)], bed) <= 50.01);
  assert.ok(levelAt([drink(126, t + 10 * MIN)], bed) > 50);
  assert.equal(latestDose([], 126, at('2026-12-26T22:30:00'), bed), null);
  assert.equal(latestDose([drink(400, now)], 200, now + 8 * HOUR, bed), null);
});

test('bedtime handles late nights and shift workers', () => {
  assert.equal(nextBedtime(at('2026-12-26T09:00:00'), '23:00').at, at('2026-12-26T23:00:00'));
  assert.deepEqual(nextBedtime(at('2026-12-27T00:05:00'), '23:00'), { at: at('2026-12-27T00:05:00'), late: true });
  assert.equal(nextBedtime(at('2026-12-26T20:00:00'), '08:30').at, at('2026-12-27T08:30:00'));
});

test('24 hour total crosses midnight', () => {
  const e = [drink(100, '2026-12-26T22:00:00'), drink(80, '2026-12-25T23:00:00')];
  assert.equal(totalSince(e, at('2026-12-27T01:00:00')), 100);
});

test('pregnancy mode caps the limit and slows clearance', () => {
  const s = { pregnant: true, dailyLimit: 400, sensitivity: 'low' };
  assert.equal(limitFor(s), 200);
  assert.equal(halfLifeFor(s), 10);
  assert.equal(limitFor({ dailyLimit: 300 }), 300);
});

test('daily totals bucket by local day', () => {
  const d = dailyTotals([drink(100, '2026-12-26T00:30:00'), drink(50, '2026-12-25T23:30:00')], at('2026-12-26T12:00:00'), 7);
  assert.equal(d.length, 7);
  assert.equal(d[6].mg, 100);
  assert.equal(d[5].mg, 50);
});

test('drink data is complete and has no duplicates', () => {
  assert.equal(new Set(DRINKS.map((d) => d.id)).size, DRINKS.length);
  for (const d of DRINKS) assert.ok(d.name && d.size && d.cat && d.mg >= 0);
  for (const id of COMMON) assert.ok(getDrink(id));
});
