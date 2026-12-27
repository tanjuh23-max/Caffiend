import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { accountStatus, getSession, pullData, pushData, signOut as apiSignOut } from './api.js';
import { updateReminders } from './reminders.js';
import { track } from './stats.js';
import { mergeData } from './merge.js';

// Same keys as the original app, so nobody loses their history.
const ENTRIES = 'caffiend_entries';
const SETTINGS = 'caffiend_settings';
const DELETED = 'cafify_deleted';
const PRO = 'cafify_pro';

const DEFAULTS = { weight: 70, sleepTime: '23:00', dailyLimit: 400, sleepThreshold: 50, sensitivity: 'normal', pregnant: false };

const read = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
};
const write = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
};
const newest = (a, b) => new Date(b.timestamp) - new Date(a.timestamp);

const Ctx = createContext(null);
export const useStore = () => useContext(Ctx);

export function StoreProvider({ children }) {
  const [entries, setEntries] = useState(() => read(ENTRIES, []).filter((e) => e?.id && !Number.isNaN(Date.parse(e.timestamp))).sort(newest));
  const [settings, setSettings] = useState(() => ({ ...DEFAULTS, ...read(SETTINGS, {}) }));
  const [deleted, setDeleted] = useState(() => read(DELETED, []));
  const [email, setEmail] = useState(() => getSession()?.email ?? null);
  const [isPro, setIsPro] = useState(() => !!getSession() && new Date(read(PRO, null)?.until ?? 0) > new Date());
  const [now, setNow] = useState(() => Date.now());
  const [synced, setSynced] = useState(false);

  useEffect(() => {
    const tick = () => setNow(Date.now());
    const id = setInterval(tick, 20_000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);

  useEffect(() => { write(ENTRIES, entries); }, [entries]);
  useEffect(() => { write(SETTINGS, settings); }, [settings]);
  useEffect(() => { write(DELETED, deleted.slice(-500)); }, [deleted]);

  // Account: check Pro, then merge the backup with what is on this device.
  const latest = useRef();
  latest.current = { entries, settings, deleted };
  const refreshAccount = useCallback(async () => {
    if (!getSession()) return false;
    try {
      const s = await accountStatus();
      write(PRO, { until: s.isPro ? s.until : null });
      setIsPro(s.isPro);
      setEmail(s.email);
      if (s.isPro) {
        const remote = await pullData();
        const m = mergeData(latest.current, remote);
        setEntries(m.entries);
        setDeleted(m.deleted);
        setSettings((cur) => ({ ...DEFAULTS, ...m.settings, ...(m.settings ? {} : cur) }));
        setSynced(true);
      }
      return s.isPro;
    } catch (e) {
      if (e.code === 'signed_out') {
        setEmail(null);
        setIsPro(false);
      }
      return null;
    }
  }, []);
  useEffect(() => { refreshAccount(); }, [refreshAccount]);

  useEffect(() => {
    const id = setTimeout(() => {
      if (synced && isPro) pushData(entries, { ...settings, _deleted: deleted.slice(-500) }).catch(() => {});
      updateReminders(entries, settings);
    }, 1500);
    return () => clearTimeout(id);
  }, [entries, settings, deleted, synced, isPro]);

  const add = useCallback((drink) => {
    const entry = { id: crypto.randomUUID(), timestamp: new Date().toISOString(), ...drink };
    setNow(Date.now());
    setEntries((list) => {
      if (list.length === 0) track('first_drink_logged');
      return [entry, ...list].sort(newest);
    });
    track('drink_logged', { mg: entry.caffeine });
    return entry;
  }, []);
  const edit = useCallback((id, patch) => setEntries((l) => l.map((e) => (e.id === id ? { ...e, ...patch, updated: Date.now() } : e)).sort(newest)), []);
  const remove = useCallback((id) => {
    setEntries((l) => l.filter((e) => e.id !== id));
    setDeleted((d) => [...d, id]);
    track('drink_removed');
  }, []);
  const restore = useCallback((entry) => {
    setDeleted((d) => d.filter((x) => x !== entry.id));
    setEntries((l) => [entry, ...l].sort(newest));
  }, []);
  const clear = useCallback(() => {
    setDeleted((d) => [...d, ...latest.current.entries.map((e) => e.id)]);
    setEntries([]);
  }, []);
  const update = useCallback((patch) => setSettings((s) => ({ ...s, ...patch, updated: Date.now() })), []);
  const signOut = useCallback(() => {
    apiSignOut();
    localStorage.removeItem(PRO);
    setEmail(null);
    setIsPro(false);
    setSynced(false);
  }, []);

  const value = useMemo(
    () => ({ entries, settings, now, email, isPro, synced, add, edit, remove, restore, clear, update, signOut, refreshAccount }),
    [entries, settings, now, email, isPro, synced, add, edit, remove, restore, clear, update, signOut, refreshAccount],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
