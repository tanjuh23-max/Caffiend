import { useState } from 'react';
import Sheet from './Sheet.jsx';
import { useStore } from '../lib/store.jsx';
import { clearAt, halfLifeFor, latestDose, levelAt, nextBedtime } from '../lib/caffeine.js';
import { clock, clockDay } from '../lib/format.js';

const pad = (n) => String(n).padStart(2, '0');
const localInput = (t) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const PORTIONS = [[0.5, 'Half'], [1, 'One'], [2, 'Two']];

// Adds a drink, or edits one that is already logged.
export default function EntrySheet({ drink, entry, onClose, onSaved }) {
  const { entries, settings, now, add, edit, remove } = useStore();
  const [qty, setQty] = useState(1);
  const [mg, setMg] = useState(String(entry?.caffeine ?? drink?.mg ?? ''));
  const [when, setWhen] = useState(entry ? localInput(entry.timestamp) : null);

  const name = entry?.name ?? drink.name;
  const amount = Math.round((Number(mg) || 0) * qty);
  const at = when ? new Date(when).getTime() : now;
  const valid = amount > 0 && amount <= 2000 && !Number.isNaN(at) && at <= Date.now() + 60_000;

  const hl = halfLifeFor(settings);
  const others = entries.filter((e) => e.id !== entry?.id);
  const next = [...others, { timestamp: at, caffeine: amount }];
  const bed = nextBedtime(now, settings.sleepTime);
  const clear = valid ? clearAt(next, now, settings.sleepThreshold, hl) : null;
  const atBed = Math.round(levelAt(next, bed.at, hl));
  const late = valid && !bed.late && clear && clear > bed.at;
  const latest = late ? latestDose(others, amount, now, bed.at, settings.sleepThreshold, hl) : null;

  const save = () => {
    const base = { caffeine: amount, timestamp: new Date(when ? at : Date.now()).toISOString() };
    if (entry) edit(entry.id, base);
    else add({ ...base, name: qty === 0.5 ? `${name}, half` : qty === 2 ? `${name}, two` : name, size: drink.size ?? '', drinkId: drink.id });
    onSaved?.();
    onClose();
  };

  return (
    <Sheet title={name} onClose={onClose}>
      {drink?.size && <p className="soft sheet-sub">{drink.size}</p>}
      {!entry && (
        <fieldset className="seg"><legend>How many</legend>
          <div>{PORTIONS.map(([v, l]) => <button type="button" key={v} aria-pressed={qty === v} onClick={() => setQty(v)}>{l}</button>)}</div>
        </fieldset>
      )}
      <div className="pair">
        <label>Caffeine each, mg<input type="number" inputMode="numeric" min="1" max="1000" value={mg} onChange={(e) => setMg(e.target.value)} /></label>
        {when ? (
          <label>When<input type="datetime-local" value={when} max={localInput(Date.now())} onChange={(e) => setWhen(e.target.value)} /></label>
        ) : (
          <div className="field">When<button type="button" className="btn quiet" onClick={() => setWhen(localInput(now))}>Just now</button></div>
        )}
      </div>
      <div className="verdict" data-late={late || undefined}>
        {!valid ? <p>Enter the caffeine in milligrams, and a time that isn’t in the future.</p>
          : bed.late ? <p>{clear ? <>Below {settings.sleepThreshold} mg at <b>{clockDay(clear, now)}</b>.</> : <>Stays under {settings.sleepThreshold} mg.</>}</p>
          : late ? <p><b>{atBed} mg</b> still in you at {clock(bed.at)}. {latest ? <>To be under {settings.sleepThreshold} mg by then, have it before {clock(latest)}.</> : <>Under {settings.sleepThreshold} mg at {clockDay(clear, now)}.</>}</p>
          : <p><b>{atBed} mg</b> left at {clock(bed.at)}, under your {settings.sleepThreshold} mg line.</p>}
        {valid && settings.weight > 0 && <p className="soft">{(amount / settings.weight).toFixed(1)} mg per kg of body weight</p>}
      </div>
      <button className="btn main wide" disabled={!valid} onClick={save}>{entry ? 'Save changes' : `Log ${amount || 0} mg`}</button>
      {entry && <button className="btn text danger wide" onClick={() => { remove(entry.id); onClose(); }}>Delete this drink</button>}
    </Sheet>
  );
}
