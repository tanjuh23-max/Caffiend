import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import EntrySheet from '../components/EntrySheet.jsx';
import { useStore } from '../lib/store.jsx';
import { DAY, dailyTotals, dayKey, halfLifeFor, levelAt, limitFor } from '../lib/caffeine.js';
import { clock, dayLabel } from '../lib/format.js';

export default function History() {
  const { entries, settings, now, isPro } = useStore();
  const [editing, setEditing] = useState(null);
  const [shown, setShown] = useState(14);
  const days = isPro ? 30 : 7;
  const limit = limitFor(settings);
  const hl = halfLifeFor(settings);

  const { bars, avg, groups, overBed, older } = useMemo(() => {
    const bars = dailyTotals(entries, now, days);
    const used = bars.filter((b) => b.mg > 0);
    const [h, m] = settings.sleepTime.split(':').map(Number);
    const overBed = used.filter((b) => {
      const bed = new Date(b.date);
      bed.setHours(h, m, 0, 0);
      if (h < 12) bed.setDate(bed.getDate() + 1);
      return bed <= now && levelAt(entries, bed.getTime(), hl) > settings.sleepThreshold;
    }).length;
    const cut = new Date(now - (days - 1) * DAY).setHours(0, 0, 0, 0);
    const map = new Map();
    let older = 0;
    for (const e of entries) {
      if (!isPro && new Date(e.timestamp) < cut) { older += 1; continue; }
      const k = dayKey(e.timestamp);
      map.set(k, [...(map.get(k) ?? []), e]);
    }
    return { bars, overBed, older, avg: used.length ? Math.round(used.reduce((n, b) => n + b.mg, 0) / used.length) : 0, groups: [...map.values()] };
  }, [entries, now, days, isPro, settings, hl]);

  const top = Math.max(limit * 1.15, ...bars.map((b) => b.mg));
  if (!entries.length) {
    return <div className="page"><h1>History</h1><p className="lead">Each day’s drinks and total will be listed here.</p><Link to="/log" className="btn main">Log a drink</Link></div>;
  }
  return (
    <div className="page">
      <h1>History</h1>
      <p className="lead">{avg ? `${avg} mg on an average day you had caffeine, over the last ${days} days.` : `Nothing logged in the last ${days} days.`}{overBed > 0 && ` You were over ${settings.sleepThreshold} mg at bedtime on ${overBed} ${overBed === 1 ? 'night' : 'nights'}.`}</p>
      <div className="bars" role="img" aria-label={`Daily totals for ${days} days. Average ${avg} milligrams.`} data-dense={days > 10 || undefined}>
        <span className="bars-limit" style={{ bottom: `calc(24px + (100% - 24px) * ${limit / top})` }}><i>{limit} mg limit</i></span>
        {bars.map((b, i) => (
          <div key={b.key} data-over={b.mg > limit || undefined}>
            <em>{b.mg && days < 10 ? Math.round(b.mg) : ''}</em><span style={{ height: `${(b.mg / top) * 100}%` }} />
            <small>{days < 10 ? b.date.toLocaleDateString([], { weekday: 'short' }) : (bars.length - 1 - i) % 7 === 0 ? b.date.getDate() : ''}</small>
          </div>
        ))}
      </div>
      {groups.slice(0, shown).map((g) => (
        <section key={g[0].id}>
          <h2 className="split">{dayLabel(g[0].timestamp, now)}<span>{Math.round(g.reduce((n, e) => n + (Number(e.caffeine) || 0), 0))} mg</span></h2>
          <ul className="rows">{g.map((e) => (
            <li key={e.id}><button onClick={() => setEditing(e)} aria-label={`Edit ${e.name}, ${e.caffeine} mg at ${clock(e.timestamp)}`}><time>{clock(e.timestamp)}</time><span>{e.name}</span><b>{Math.round(e.caffeine)} mg</b></button></li>
          ))}</ul>
        </section>
      ))}
      {groups.length > shown && <button className="btn quiet wide" onClick={() => setShown(shown + 30)}>Show earlier days</button>}
      {older > 0 && <section className="note"><div><h3>{older} older {older === 1 ? 'drink is' : 'drinks are'} saved on this device</h3><p>Pro shows your full history. You can also download everything for free from the You page.</p></div><div className="note-act"><Link to="/pro" className="btn main small">See Pro</Link></div></section>}
      {editing && <EntrySheet entry={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}
