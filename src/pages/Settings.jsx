import { useState } from 'react';
import { Link } from 'react-router-dom';
import Install from '../components/Install.jsx';
import SignIn from '../components/SignIn.jsx';
import { useStore } from '../lib/store.jsx';
import { deleteAccount } from '../lib/api.js';
import { disableReminders, enableReminders, reminderSupport, remindersOn } from '../lib/reminders.js';
import { setStatsOff, statsOff, track } from '../lib/stats.js';

const SPEEDS = [['low', 'Fast', 'Half gone in about 4 hours. Common in smokers.'], ['normal', 'Average', 'Half gone in about 5.7 hours.'], ['high', 'Slow', 'Half gone in about 7.5 hours. The combined pill can make it slower still.']];

function Switch({ label, hint, on, onChange, busy }) {
  return <label className="switch"><span>{label}{hint && <small>{hint}</small>}</span><input type="checkbox" role="switch" checked={on} disabled={busy} onChange={(e) => onChange(e.target.checked)} /></label>;
}
function NumberField({ label, hint, value, min, max, onSave, disabled }) {
  const [v, setV] = useState(String(value));
  const n = Number(v);
  const ok = v !== '' && n >= min && n <= max;
  return (
    <label className="line"><span>{label}<small data-bad={!ok || undefined}>{ok ? hint : `Between ${min} and ${max}`}</small></span>
      <input type="number" inputMode="numeric" value={disabled ? value : v} disabled={disabled} min={min} max={max} aria-invalid={!ok} onChange={(e) => { setV(e.target.value); const x = Number(e.target.value); if (e.target.value !== '' && x >= min && x <= max) onSave(x); }} /></label>
  );
}

export default function Settings() {
  const { settings, update, entries, clear, email, isPro, signOut } = useStore();
  const [rem, setRem] = useState(remindersOn);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [stats, setStats] = useState(!statsOff());
  const support = reminderSupport();

  const toggleRem = async (on) => {
    setBusy(true);
    setMsg('');
    try {
      if (on) {
        const ok = await enableReminders(entries, settings);
        setRem(ok);
        if (ok) track('reminders_on');
        else setMsg('Notifications are switched off for Cafify in your phone or browser settings.');
      } else {
        await disableReminders();
        setRem(false);
      }
    } catch {
      setMsg('That didn’t work. Check your connection and try again.');
    }
    setBusy(false);
  };
  const exportCsv = () => {
    const cell = (s) => `"${String(s ?? '').replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
    const csv = ['Time,Drink,Size,Caffeine mg', ...entries.map((e) => [e.timestamp, e.name, e.size, e.caffeine].map(cell).join(','))].join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = 'cafify-drinks.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const speed = SPEEDS.find((s) => s[0] === settings.sensitivity) ?? SPEEDS[1];

  return (
    <div className="page">
      <h1>You</h1>
      <section>
        <h2>Sleep</h2>
        <label className="line"><span>Bedtime<small>Works for night shifts too</small></span><input type="time" value={settings.sleepTime} onChange={(e) => e.target.value && update({ sleepTime: e.target.value })} /></label>
        <NumberField label="Bedtime line, mg" hint="How much caffeine you can sleep with. 50 is a starting point, not a medical figure" value={settings.sleepThreshold} min={10} max={150} onSave={(sleepThreshold) => update({ sleepThreshold })} />
        {support === 'ok' && <Switch label="Reminders" hint="Before your last coffee of the day, and when you drop under your line" on={rem} busy={busy} onChange={toggleRem} />}
        {support === 'install-first' && <p className="soft pad">For reminders on iPhone, first add Cafify to your home screen: tap Share, then Add to Home Screen, and open it from there.</p>}
        {support === 'blocked' && <p className="soft pad">Reminders are blocked. Allow notifications for Cafify in your phone or browser settings to use them.</p>}
        {support === 'none' && <p className="soft pad">This browser can’t show reminders.</p>}
        {msg && <p className="warn" role="alert">{msg}</p>}
      </section>
      <section>
        <h2>Your body</h2>
        <fieldset className="seg" disabled={settings.pregnant}><legend>How fast you clear caffeine</legend>
          <div>{SPEEDS.map(([k, l]) => <button type="button" key={k} aria-pressed={!settings.pregnant && speed[0] === k} onClick={() => update({ sensitivity: k })}>{l}</button>)}</div>
          <p className="soft">{settings.pregnant ? 'Set by pregnancy mode, about 10 hours to halve.' : speed[2]}</p>
        </fieldset>
        <Switch label="I’m pregnant" hint="Uses the NHS limit of 200 mg a day and a slower rate. Late in pregnancy it can be slower still" on={!!settings.pregnant} onChange={(pregnant) => update({ pregnant })} />
        <NumberField key={`l${settings.pregnant}`} label="Daily limit, mg" hint="400 is the usual guide for healthy adults" value={settings.pregnant ? Math.min(200, settings.dailyLimit) : settings.dailyLimit} min={0} max={600} disabled={settings.pregnant} onSave={(dailyLimit) => update({ dailyLimit })} />
        <NumberField label="Weight, kg" hint="Only used to show mg per kg" value={settings.weight} min={30} max={300} onSave={(weight) => update({ weight })} />
      </section>
      <section>
        <h2>Account</h2>
        {email ? (
          <>
            <p className="line"><span>{email}<small>{isPro ? 'Pro. Your drinks are backed up and synced' : 'Signed in, without Pro'}</small></span><button className="btn quiet small" onClick={signOut}>Sign out</button></p>
            {!isPro && <Link to="/pro" className="btn main wide">See Pro</Link>}
          </>
        ) : <><p className="soft pad">You don’t need an account to use Cafify. Sign in if you have Pro.</p><SignIn /></>}
      </section>
      <section>
        <h2>Your data</h2>
        <button className="line link" onClick={exportCsv} disabled={!entries.length}><span>Download your drinks<small>{entries.length} saved, as a spreadsheet file</small></span></button>
        <Switch label="Count my visits" hint="Helps improve Cafify. No names, emails or drink names, and never shared" on={stats} onChange={(on) => { setStatsOff(!on); setStats(on); }} />
        <Confirm label="Delete all drinks" ask={`Delete all ${entries.length} drinks${isPro ? ' here and in your backup' : ' from this device'}?`} act={clear} disabled={!entries.length} />
        {email && <Confirm label="Delete my account" ask="Delete your account and its backup? Drinks on this device stay." act={async () => { try { await deleteAccount(); signOut(); } catch { setMsg('Couldn’t delete your account. Try again when you’re online.'); } }} />}
      </section>
      <Install />
      <p className="soft foot-links"><Link to="/privacy">Privacy</Link><Link to="/terms">Terms</Link></p>
    </div>
  );
}

function Confirm({ label, ask, act, disabled }) {
  const [open, setOpen] = useState(false);
  if (!open) return <button className="line link danger" disabled={disabled} onClick={() => setOpen(true)}><span>{label}</span></button>;
  return <div className="line" role="alert"><span>{ask}</span><span className="note-act"><button className="btn quiet small danger" onClick={() => { act(); setOpen(false); }}>Delete</button><button className="btn text small" onClick={() => setOpen(false)}>Keep</button></span></div>;
}
