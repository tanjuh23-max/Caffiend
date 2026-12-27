import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Finder } from './Log.jsx';
import { CATEGORIES, searchDrinks } from '../data/drinks.js';

export default function Drinks() {
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('all');
  const found = searchDrinks(q, cat);
  const groups = CATEGORIES.map((c) => ({ ...c, items: found.filter((d) => d.cat === c.id) })).filter((g) => g.items.length);
  return (
    <div className="page">
      <h1>Caffeine in drinks</h1>
      <Finder {...{ q, setQ, cat, setCat }} />
      {!groups.length && <p className="lead">Nothing matches “{q}”. You can <Link to="/log">log it yourself</Link> with the caffeine from the label.</p>}
      {groups.map((g) => (
        <section key={g.id}>
          <h2>{g.label}</h2>
          <ul className="rows two links">{g.items.map((d) => <li key={d.id}><Link to={`/caffeine/${d.id}`}><span>{d.name}<small>{d.size}</small></span><b>{d.mg} mg</b></Link></li>)}</ul>
        </section>
      ))}
    </div>
  );
}
