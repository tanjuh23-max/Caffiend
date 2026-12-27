// First-party visit counting. No third-party scripts, no emails, no drink names, and one switch to turn it off.
import { logEvent, logSession } from './api.js';

const OFF = 'cafify_stats_off';
const ID = 'caffiend_device_id';
const SOURCE = 'cafify_source';
const live = () => location.hostname === 'cafify.app';

export const statsOff = () => localStorage.getItem(OFF) === '1';
export function setStatsOff(off) {
  if (off) {
    localStorage.setItem(OFF, '1');
    localStorage.removeItem(ID);
    localStorage.removeItem(SOURCE);
  } else localStorage.removeItem(OFF);
}

function deviceId() {
  let id = localStorage.getItem(ID);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(ID, id);
  }
  return id;
}

// Where the person first came from: a ?utm_source or ?ref tag, else the referring site's name.
function source() {
  let s = localStorage.getItem(SOURCE);
  if (s) return s;
  const q = new URLSearchParams(location.search);
  s = q.get('utm_source') || q.get('ref') || '';
  if (!s && document.referrer) {
    try {
      const h = new URL(document.referrer).hostname.replace(/^www\./, '');
      if (h !== location.hostname) s = h;
    } catch { /* unreadable referrer */ }
  }
  s = (s || 'direct').toLowerCase().slice(0, 60);
  localStorage.setItem(SOURCE, s);
  return s;
}

export function track(event, properties = {}) {
  try {
    if (!live() || statsOff()) return;
    logEvent({ device_id: deviceId(), event, properties: { ...properties, source: source(), v: 2 } });
  } catch { /* storage blocked */ }
}

let sessionDay = null;
export function trackSession() {
  try {
    const day = new Date().toDateString();
    if (!live() || statsOff() || sessionDay === day) return;
    sessionDay = day;
    logSession({ device_id: deviceId() });
    track('app_opened', { installed: matchMedia('(display-mode: standalone)').matches });
  } catch { /* storage blocked */ }
}
