import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeData } from '../src/lib/merge.js';
import { planReminders } from '../src/lib/reminders.js';
import { nextBedtime, HOUR, MIN } from '../src/lib/caffeine.js';

const e = (id, extra = {}) => ({ id, caffeine: 100, timestamp: '2026-12-26T09:00:00Z', ...extra });

test('merge keeps both sides, newest edit wins, deletions stay deleted', () => {
  const m = mergeData(
    { entries: [e('a'), e('b', { caffeine: 50, updated: 5 })], deleted: ['c'], settings: { sleepTime: '22:00', updated: 9 } },
    { entries: [e('b', { updated: 2 }), e('c'), e('d'), e('x')], settings: { sleepTime: '23:30', updated: 3, _deleted: ['x'] } },
  );
  assert.deepEqual(m.entries.map((x) => x.id).sort(), ['a', 'b', 'd']);
  assert.equal(m.entries.find((x) => x.id === 'b').caffeine, 50);
  assert.equal(m.settings.sleepTime, '22:00');
  assert.ok(!('_deleted' in m.settings));
});

test('a new device takes settings from the backup, and an empty backup is harmless', () => {
  assert.equal(mergeData({ entries: [], settings: { sleepTime: '23:00' } }, { entries: [], settings: { sleepTime: '21:00' } }).settings.sleepTime, '21:00');
  assert.equal(mergeData({ entries: [e('a')], settings: {} }, null).entries.length, 1);
});

const S = { sleepTime: '23:00', sleepThreshold: 50, sensitivity: 'normal' };
test('reminders cover the coming week, once a day, all in the future', () => {
  const now = new Date('2026-12-26T08:00:00').getTime();
  const r = planReminders([], S, now).filter((x) => x.kind === 'cutoff');
  assert.equal(r.length, 7);
  for (const x of r) {
    assert.ok(x.at > now);
    const bed = nextBedtime(x.at, S.sleepTime).at;
    assert.ok(bed - x.at > 4 * HOUR && bed - x.at < 8 * HOUR);
  }
});

test('no reminder arrives in the middle of the night', () => {
  const now = new Date('2026-12-26T21:00:00').getTime();
  const r = planReminders([e('a', { caffeine: 300, timestamp: new Date(now).toISOString() })], S, now);
  assert.equal(r.filter((x) => x.kind === 'clear').length, 0);
  for (const x of r) {
    const h = new Date(x.at).getHours();
    assert.ok(h >= 8 && h < 23);
  }
});
