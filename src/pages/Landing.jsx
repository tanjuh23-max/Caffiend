import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Chart from '../components/Chart.jsx';
import { DRINKS, getDrink } from '../data/drinks.js';
import { clearAt, HALF_LIFE, HOUR, latestDose, levelAt, PREGNANT_HALF_LIFE, timeToClear } from '../lib/caffeine.js';
import { clock, clockDay, duration } from '../lib/format.js';

const PICKS = ['flat-white', 'latte-md', 'drip-coffee-md', 'instant-coffee', 'costa-flat-white', 'english-breakfast', 'green-tea', 'coca-cola-330', 'red-bull-250', 'monster-original-500', 'preworkout-200'];
const LOOKUPS = ['flat-white', 'costa-flat-white', 'cold-brew', 'monster-original-500', 'red-bull-250', 'nocco-caribbean', 'english-breakfast', 'diet-coke-330', 'pro-plus'];

export default function Landing() {
  const day = useMemo(() => new Date().setHours(0, 0, 0, 0), []);
  const [id, setId] = useState('flat-white');
  const [mins, setMins] = useState(16 * 60);
  const [bedH, setBedH] = useState(23);
  const d = getDrink(id);
  const set = (h) => { const t = new Date(day); t.setHours(h); return t.getTime(); };
  const at = day + mins * 60_000;
  const bed = set(bedH);
  const from = set(6);
  const entries = useMemo(() => [{ timestamp: at, caffeine: d.mg }], [at, d.mg]);
  const left = Math.round(levelAt(entries, bed));
  const clear = clearAt(entries, at);
  const late = clear && clear > bed;
  const last = latestDose([], d.mg, from, bed);

  return (
    <>
      <section className="hero">
        <div className="hero-top">
          <div className="hero-copy">
            <h1>Will this coffee still be in you at bedtime?</h1>
            <p>Cafify works out how much caffeine is left in you, and when it’s low enough to sleep. Free, with no sign-up.</p>
            <Link to="/app" className="btn main">Track today’s caffeine</Link>
          </div>
          <form className="ask" onSubmit={(e) => e.preventDefault()}>
            <label>Drink<select value={id} onChange={(e) => setId(e.target.value)}>{PICKS.map((p) => <option key={p} value={p}>{getDrink(p).name}, {getDrink(p).mg} mg</option>)}</select></label>
            <label><span className="split">Had at <b>{clock(at)}</b></span><input type="range" min={360} max={1320} step={15} value={mins} onChange={(e) => setMins(+e.target.value)} aria-valuetext={clock(at)} /></label>
            <label>Bedtime<select value={bedH} onChange={(e) => setBedH(+e.target.value)}>{[21, 22, 23, 24, 25].map((h) => <option key={h} value={h}>{clock(set(h))}</option>)}</select></label>
            <output className="answer">
              <strong>{left} mg left at bedtime</strong>
              <span>{!clear ? 'It never reaches 50 mg, so it’s unlikely to be what keeps you up.' : late ? `It drops under 50 mg at ${clockDay(clear, day)}.${last ? ` Have it by ${clock(last)} to be clear in time.` : ''}` : `It’s under 50 mg by ${clock(clear)}.`}</span>
            </output>
          </form>
        </div>
        <Chart entries={entries} now={at} bedtime={bed} from={from} to={set(28)} threshold={50} halfLife={HALF_LIFE.normal} height={340} showNow={false} label={`${d.name} at ${clock(at)}: ${left} milligrams left at ${clock(bed)}.`} />
      </section>

      <section className="band">
        <div className="col-head"><h2>What you get each day</h2></div>
        <dl className="plain">
          <div><dt>Your level now</dt><dd>Every drink you log adds to one running total. It carries on past midnight, so late nights and night shifts work too.</dd></div>
          <div><dt>Your last coffee time</dt><dd>The latest you can have your usual drink and still be under your line at bedtime.</dd></div>
          <div><dt>A nudge before it’s too late</dt><dd>Turn on reminders and your phone tells you before that time, even with Cafify closed.</dd></div>
          <div><dt>One tap for the usual</dt><dd>Your regular drinks sit on the first screen. There are {DRINKS.length} more to search, or type in your own.</dd></div>
        </dl>
      </section>

      <section className="band">
        <div className="col-head"><h2>People clear caffeine at different speeds</h2><p>One flat white, {getDrink('flat-white').mg} mg, and how long it takes to fall under 50 mg. You choose your speed, and can change it if the times don’t match how you sleep.</p></div>
        <ul className="speeds">
          {[['Fast', HALF_LIFE.low], ['Average', HALF_LIFE.normal], ['Slow', HALF_LIFE.high], ['Pregnant', PREGNANT_HALF_LIFE]].map(([n, h]) => {
            const t = timeToClear(getDrink('flat-white').mg, 50, h);
            return <li key={n}><span>{n}</span><i><b style={{ width: `${(t / (14 * HOUR)) * 100}%` }} /></i><em>{duration(Math.round(t / 6e5) * 6e5)}</em></li>;
          })}
        </ul>
      </section>

      <section className="band">
        <div className="col-head"><h2>Look up a drink</h2><p>Typical amounts for a standard serving. Cafés and blends vary.</p></div>
        <div>
          <ul className="rows two links">{LOOKUPS.map((x) => <li key={x}><Link to={`/caffeine/${x}`}><span>{getDrink(x).name}<small>{getDrink(x).size}</small></span><b>{getDrink(x).mg} mg</b></Link></li>)}</ul>
          <Link to="/caffeine" className="btn quiet">See all {DRINKS.length} drinks</Link>
        </div>
      </section>

      <section className="band">
        <div className="col-head"><h2>Questions</h2></div>
        <div className="faq">
          <details><summary>Why 50 mg at bedtime?</summary><p>It’s a sensible starting point, about the amount in half a mug of filter coffee. It isn’t a medical limit. If you sleep badly under it, lower it on the You page.</p></details>
          <details><summary>How accurate is it?</summary><p>It’s an estimate. Cafify assumes a drink is absorbed over 45 minutes, then halves at a steady rate, on average every 5.7 hours. Smoking, the pill, pregnancy, some medicines and your genes all change that rate.</p></details>
          <details><summary>What costs money?</summary><p>Tracking and reminders are free, with no limit on drinks. <Link to="/pro">Pro is £9.99 once</Link>, and adds barcode scanning, your full history on screen and backup between devices.</p></details>
          <details><summary>Where are my drinks stored?</summary><p>On your device. They’re only sent to us if you buy Pro and sign in, so they can be backed up. <Link to="/privacy">Read the privacy page</Link>.</p></details>
        </div>
      </section>

      <section className="band">
        <div className="col-head"><h2>Read more</h2></div>
        <ul className="reads">
          <li><a href="/blog/caffeine-half-life.html">How long coffee really lasts</a></li>
          <li><a href="/blog/caffeine-and-sleep.html">What caffeine does to your sleep</a></li>
          <li><a href="/blog/how-much-caffeine-too-much.html">How much caffeine is too much</a></li>
          <li><a href="/blog/monster-energy-caffeine.html">Every Monster flavour compared</a></li>
        </ul>
      </section>
    </>
  );
}
