import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Chart from '../components/Chart.jsx';
import EntrySheet from '../components/EntrySheet.jsx';
import { DRINKS, getDrink } from '../data/drinks.js';
import { useStore } from '../lib/store.jsx';
import { halfLifeFor, HOUR, latestDose, levelAt, limitFor, nextBedtime, timeToClear } from '../lib/caffeine.js';
import { clock, duration } from '../lib/format.js';
import { NotFound } from '../App.jsx';

export default function Drink() {
  const { id } = useParams();
  const d = getDrink(id);
  const { settings, now } = useStore();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  useEffect(() => { if (d) document.title = `How much caffeine is in ${d.name}? ${d.mg} mg | Cafify`; }, [d]);

  const hl = halfLifeFor(settings);
  const line = settings.sleepThreshold;
  const morning = new Date(now).setHours(5, 0, 0, 0);
  const bed = nextBedtime(morning, settings.sleepTime);
  const last = d ? latestDose([], d.mg, morning, bed.at, line, hl) : null;
  const had = last && last < bed.at - HOUR ? last : bed.at - 6 * HOUR;
  const entries = useMemo(() => [{ timestamp: had, caffeine: d?.mg ?? 0 }], [had, d]);
  if (!d) return <NotFound />;

  const clears = timeToClear(d.mg, line, hl);
  const near = DRINKS.filter((x) => x.cat === d.cat && x.id !== d.id).sort((a, b) => Math.abs(a.mg - d.mg) - Math.abs(b.mg - d.mg)).slice(0, 6);
  const limit = limitFor(settings);

  return (
    <div className="page">
      <p className="crumb"><Link to="/caffeine">All drinks</Link></p>
      <div className="now"><p className="figure"><span>{d.mg}</span> mg</p><div><h1>Caffeine in {d.name}</h1><p className="soft">{d.size}, typical amount</p></div></div>
      {d.mg > 0 && <Chart entries={entries} now={had} bedtime={bed.at} from={had - 2 * HOUR} to={bed.at + 5 * HOUR} threshold={line} halfLife={hl} showNow={false} label={`${d.name} at ${clock(had)} leaves ${Math.round(levelAt(entries, bed.at, hl))} milligrams at ${clock(bed.at)}.`} />}
      <dl className="board">
        <div><dt>Time to fall under {line} mg</dt><dd>{clears ? duration(Math.round(clears / 6e5) * 6e5) : 'Never reaches it'}</dd></div>
        <div><dt>Latest for a {clock(bed.at)} bedtime</dt><dd>{!clears ? 'Any time' : last ? clock(last) : 'Too strong for that'}</dd></div>
        <div><dt>Share of a {limit} mg day</dt><dd>{limit ? Math.round((d.mg / limit) * 100) : 0}%</dd></div>
      </dl>
      {d.mg > 0 && <button className="btn main wide" onClick={() => setOpen(true)}>Log this drink</button>}
      <section><h2>Similar strength</h2><ul className="rows two links">{near.map((x) => <li key={x.id}><Link to={`/caffeine/${x.id}`}><span>{x.name}<small>{x.size}</small></span><b>{x.mg} mg</b></Link></li>)}</ul></section>
      {open && <EntrySheet drink={d} onClose={() => setOpen(false)} onSaved={() => nav('/app')} />}
    </div>
  );
}
