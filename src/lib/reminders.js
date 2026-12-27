// Web push reminders. The server is told only when to send and which of two fixed messages to use.
import { push } from './api.js';
import { latestDose, clearAt, nextBedtime, halfLifeFor, DAY, HOUR, MIN } from './caffeine.js';

const KEY = 'cafify_reminders';

export const remindersOn = () => localStorage.getItem(KEY) === '1' && typeof Notification !== 'undefined' && Notification.permission === 'granted';

export function reminderSupport() {
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  if ('PushManager' in window && 'serviceWorker' in navigator && 'Notification' in window) return Notification.permission === 'denied' ? 'blocked' : 'ok';
  return ios && !installed ? 'install-first' : 'none';
}

const toBytes = (b64) => {
  const s = atob((b64 + '='.repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
};

// Seven days of "last coffee" reminders, plus one for when tonight's caffeine clears.
export function planReminders(entries, settings, now = Date.now()) {
  const hl = halfLifeFor(settings);
  const out = [];
  const mg = 100;
  for (let i = 0; i < 7; i++) {
    const day = i === 0 ? now : new Date(now + i * DAY).setHours(4, 0, 0, 0);
    const bed = nextBedtime(day, settings.sleepTime);
    if (bed.late) continue;
    const at = latestDose(i === 0 ? entries : [], mg, day, bed.at, settings.sleepThreshold, hl);
    const send = at && at - 15 * MIN;
    if (send && send > now + 5 * MIN && !out.some((r) => Math.abs(r.at - send) < 6 * HOUR)) out.push({ kind: 'cutoff', at: send });
  }
  const clear = clearAt(entries, now, settings.sleepThreshold, hl);
  if (clear && clear > now + 10 * MIN) {
    const bed = nextBedtime(now, settings.sleepTime);
    // Never wake someone to tell them they could be asleep.
    if (!bed.late && clear <= bed.at + 30 * MIN) out.push({ kind: 'clear', at: Math.round(clear) });
  }
  return out;
}

export async function enableReminders(entries, settings) {
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') return false;
  const reg = await navigator.serviceWorker.ready;
  const { key } = await push({ action: 'key' });
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toBytes(key) }));
  await push({ action: 'set', subscription: sub.toJSON(), reminders: planReminders(entries, settings) });
  localStorage.setItem(KEY, '1');
  return true;
}

export async function updateReminders(entries, settings) {
  if (!remindersOn()) return;
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (sub) await push({ action: 'set', subscription: sub.toJSON(), reminders: planReminders(entries, settings) });
  } catch { /* offline: the next change or open sends it again */ }
}

export async function disableReminders() {
  localStorage.removeItem(KEY);
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.getSubscription();
  if (sub) {
    await push({ action: 'remove', endpoint: sub.endpoint });
    await sub.unsubscribe();
  }
}
