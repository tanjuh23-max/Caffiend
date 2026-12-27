import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Chart from '../components/Chart.jsx';
import EntrySheet from '../components/EntrySheet.jsx';
import Install from '../components/Install.jsx';
import { useStore } from '../lib/store.jsx';
import { getDrink, COMMON } from '../data/drinks.js';
import { clearAt, DAY, halfLifeFor, HOUR, latestDose, levelAt, limitFor, MIN, nextBedtime, peakAfter, totalSince } from '../lib/caffeine.js';
import { clock, clockDay, duration } from '../lib/format.js';

export default function Today() {
  const { entries, settings, now, add, remove } = useStore();
  const [editing, setEditing] = useState(null);
  const [undo, setUndo] = useState(null);
  const [hideInstall, setHideInstall] = useState(() => localStorage.getItem('cafify_install_hidden') === '1');

  const hl = halfLifeFor(settings);
  const line = settings.sleepThreshold;
  const v = useMemo(() => {
    const level = levelAt(entries, now, hl);
    const bed = nextBedtime(now, settings.sleepTime);
    const recent = entries.filter((e) => now - new Date(e.timestamp) < DAY);
    const firstAt = Math.min(now - 3 * HOUR, ...recent.filter((e) => now - new Date(e.timestamp) < 9 * HOUR).map((e) => new Date(e.timestamp) - 30 * MIN));
    return {
      level, bed, recent,
      peak: peakAfter(entries, now, hl),
      clear: clearAt(entries, now, line, hl),
      atBed: levelAt(entries, bed.at, hl),
      total: totalSince(entries, now),
      from: firstAt,
      to: Math.max(bed.at + 4 * HOUR, now + 7 * HOUR),
    };
  }, [entries, settings.sleepTime, line, hl, now]);

  // One-tap repeats: your own recent drinks, most frequent first. Common drinks fill in for new people.
  const repeats = useMemo(() => {
    const seen = new Map();
    for (const e of entries.slice(0, 60)) {
      const k = `${e.name}|${e.caffeine}`;
      const s = seen.get(k) ?? { name: e.name, caffeine: e.caffeine, size: e.size, drinkId: e.drinkId, n: 0 };
      s.n += 1;
      seen.set(k, s);
    }
    const mine = [...seen.values()].sort((a, b) => b.n - a.n);
    const fill = COMMON.map(getDrink).map((d) => ({ name: d.name, caffeine: d.mg, size: d.size, drinkId: d.id })).filter((d) => !seen.has(`${d.name}|${d.caffeine}`));
    return [...mine, ...fill].slice(0, 4);
  }, [entries]);

  const usual = repeats[0];
  const last = useMemo(() => latestDose(entries, usual.caffeine, now, v.bed.at, line, hl), [entries, usual, now, v.bed.at, line, hl]);
  const limit = limitFor(settings);
  const rising = v.peak.mg - v.level > 2;
  const none = v.level < 1 && !v.clear;

  const headline = none ? 'No caffeine in you'
    : !v.clear ? `Under ${line} mg, and staying there`
    : v.bed.late ? `Under ${line} mg at ${clockDay(v.clear, now)}`
    : v.clear <= v.bed.at ? `Under ${line} mg by ${clockDay(v.clear, now)}, before bed`
    : `Still over ${line} mg at bedtime`;

  const quick = (r) => {
    const e = add({ name: r.name, caffeine: r.caffeine, size: r.size, drinkId: r.drinkId });
    setUndo({ text: `${r.name} logged`, act: () => remove(e.id) });
  };
  return (
    <div className="page today">
      <div className="now">
        <p className="figure"><span>{Math.round(v.level)}</span> mg</p>
        <div>
          <h1>{headline}</h1>
          <p className="soft">{none ? 'Log a drink to see how long it stays.' : rising ? `Rising to about ${Math.round(v.peak.mg)} mg at ${clock(v.peak.at)}` : v.clear ? `Falling, ${duration(v.clear - now)} to go` : 'In you now, and falling'}</p>
        </div>
      </div>

      <Chart entries={entries} now={now} bedtime={v.bed.at} from={v.from} to={v.to} threshold={line} halfLife={hl}
        label={`Caffeine level chart. ${Math.round(v.level)} milligrams now, ${Math.round(v.atBed)} at bedtime.`} />

      <dl className="board">
        <div><dt>{v.bed.late ? 'In you now, past bedtime' : `Left at bedtime, ${clock(v.bed.at)}`}</dt><dd>{Math.round(v.atBed)} mg</dd></div>
        <div><dt>Under {line} mg</dt><dd>{v.clear ? clockDay(v.clear, now) : 'Now'}</dd></div>
        <div><dt>Latest {usual.name}</dt><dd>{v.bed.late ? 'Tomorrow' : last ? `by ${clock(last)}` : 'Not today'}</dd></div>
        <div data-over={v.total > limit || undefined}><dt>Last 24 hours, limit {limit} mg</dt><dd>{Math.round(v.total)} mg</dd></div>
      </dl>
      {v.total > limit && <p className="warn">You’re over {limit} mg in 24 hours{settings.pregnant ? ', the NHS limit in pregnancy' : ''}. If you feel unwell, or your heart is racing, call 111.</p>}

      <section>
        <h2>{entries.length ? 'Have it again' : 'Start with one of these'}</h2>
        <ul className="repeat">
          {repeats.map((r) => (
            <li key={`${r.name}${r.caffeine}`}><button onClick={() => quick(r)}><span>{r.name}</span><small>{r.caffeine} mg</small></button></li>
          ))}
        </ul>
        <Link to="/log" className="btn main wide">Log a different drink</Link>
      </section>

      {v.recent.length > 0 && (
        <section>
          <h2>Last 24 hours</h2>
          <ul className="rows">
            {v.recent.map((e) => (
              <li key={e.id}><button onClick={() => setEditing(e)} aria-label={`Edit ${e.name}, ${e.caffeine} mg at ${clock(e.timestamp)}`}>
                <time>{clock(e.timestamp)}</time><span>{e.name}</span><b>{Math.round(e.caffeine)} mg</b>
              </button></li>
            ))}
          </ul>
        </section>
      )}

      {entries.length > 0 && !hideInstall && <Install onDismiss={() => { localStorage.setItem('cafify_install_hidden', '1'); setHideInstall(true); }} />}

      {editing && <EntrySheet entry={editing} onClose={() => setEditing(null)} />}
      <div className="toast-wrap" role="status">{undo && <Toast key={undo.text + entries.length} {...undo} done={() => setUndo(null)} />}</div>
    </div>
  );
}

function Toast({ text, act, done }) {
  useEffect(() => {
    const id = setTimeout(done, 6000);
    return () => clearTimeout(id);
  }, []);
  return <div className="toast"><span>{text}</span><button onClick={() => { act(); done(); }}>Undo</button></div>;
}
