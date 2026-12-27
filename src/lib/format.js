export const clock = (t) => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

export function duration(ms) {
  const mins = Math.max(0, Math.round(ms / 60_000));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
}

const startOfDay = (t) => new Date(t).setHours(0, 0, 0, 0);

export function dayLabel(t, now = Date.now()) {
  const diff = Math.round((startOfDay(now) - startOfDay(t)) / 86_400_000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  if (diff === -1) return 'Tomorrow';
  return new Date(t).toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });
}

export const clockDay = (t, now = Date.now()) => {
  const l = dayLabel(t, now);
  return l === 'Today' ? clock(t) : `${clock(t)} ${l.toLowerCase() === 'tomorrow' || l === 'Yesterday' ? l.toLowerCase() : l}`;
};
