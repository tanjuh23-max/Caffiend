import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ScanBarcode, Search } from 'lucide-react';
import EntrySheet from '../components/EntrySheet.jsx';
import { CATEGORIES, COMMON, getDrink, searchDrinks } from '../data/drinks.js';
import { useStore } from '../lib/store.jsx';

export function Finder({ q, setQ, cat, setCat }) {
  return (
    <>
      <label className="search"><Search size={18} strokeWidth={1.75} aria-hidden /><span className="vh">Search drinks</span><input type="search" placeholder="Search 278 drinks" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" /></label>
      <div className="chips" role="group" aria-label="Type of drink">
        {[{ id: 'all', label: 'All' }, ...CATEGORIES].map((c) => <button key={c.id} aria-pressed={cat === c.id} onClick={() => setCat(c.id)}>{c.label}</button>)}
      </div>
    </>
  );
}

export default function Log() {
  const { entries } = useStore();
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('all');
  const [picked, setPicked] = useState(null);
  const plain = !q.trim() && cat === 'all';

  const recent = useMemo(() => {
    const seen = new Map();
    for (const e of entries) {
      const k = `${e.name}|${e.caffeine}`;
      if (!seen.has(k)) seen.set(k, { id: e.drinkId, name: e.name, mg: e.caffeine, size: e.size ?? '' });
      if (seen.size === 5) break;
    }
    return [...seen.values()];
  }, [entries]);
  const list = plain ? COMMON.map(getDrink) : searchDrinks(q, cat);
  const row = (d) => (
    <li key={(d.id ?? d.name) + d.mg}><button onClick={() => setPicked(d)}><span>{d.name}<small>{d.size}</small></span><b>{d.mg} mg</b></button></li>
  );

  return (
    <div className="page">
      <div className="title-row"><h1>Log a drink</h1><Link to="/scanner" className="btn quiet small"><ScanBarcode size={18} strokeWidth={1.75} aria-hidden />Scan</Link></div>
      <Finder {...{ q, setQ, cat, setCat }} />
      {plain && recent.length > 0 && <section><h2>Your recent drinks</h2><ul className="rows two">{recent.map(row)}</ul></section>}
      <section>
        <h2>{plain ? 'Common drinks' : `${list.length} ${list.length === 1 ? 'drink' : 'drinks'}`}</h2>
        <ul className="rows two">
          {list.map(row)}
          <li><button onClick={() => setPicked({ name: q.trim() || 'My drink', mg: '', size: '' })}><span>{q.trim() ? `Add “${q.trim()}” yourself` : 'Something else'}<small>Type in the caffeine from the label</small></span></button></li>
        </ul>
      </section>
      {picked && <EntrySheet drink={picked} onClose={() => setPicked(null)} onSaved={() => nav('/app')} />}
    </div>
  );
}
