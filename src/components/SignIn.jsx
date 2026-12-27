import { useState } from 'react';
import { sendCode, verifyCode } from '../lib/api.js';
import { useStore } from '../lib/store.jsx';

const ERR = {
  offline: 'You seem to be offline. Try again when you’re connected.',
  bad_email: 'That email address doesn’t look right.',
  too_many: 'Too many codes requested. Wait 15 minutes and try again.',
  bad_code: 'That code is wrong or has expired. Check the latest email, or ask for a new one.',
  email_failed: 'We couldn’t send the email just now. Try again shortly.',
};

export default function SignIn({ onDone }) {
  const { refreshAccount } = useStore();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState('email');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const run = (fn) => async (e) => {
    e.preventDefault();
    setBusy(true);
    setErr('');
    try {
      await fn();
    } catch (x) {
      setErr(ERR[x.code] ?? 'Something went wrong. Try again in a minute.');
    }
    setBusy(false);
  };
  const send = run(async () => { await sendCode(email.trim()); setStep('code'); });
  const check = run(async () => { await verifyCode(email.trim(), code.trim()); await refreshAccount(); onDone?.(); });

  return step === 'email' ? (
    <form className="signin" onSubmit={send}>
      <label>Email<input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} aria-describedby={err ? 'si-err' : undefined} /></label>
      {err && <p className="warn" id="si-err" role="alert">{err}</p>}
      <button className="btn quiet wide" disabled={busy}>{busy ? 'Sending' : 'Email me a code'}</button>
    </form>
  ) : (
    <form className="signin" onSubmit={check}>
      <label>Code sent to {email.trim()}<input inputMode="numeric" autoComplete="one-time-code" required pattern="[0-9 ]{6,10}" value={code} onChange={(e) => setCode(e.target.value)} autoFocus aria-describedby={err ? 'si-err' : undefined} /></label>
      {err && <p className="warn" id="si-err" role="alert">{err}</p>}
      <button className="btn main wide" disabled={busy}>{busy ? 'Checking' : 'Sign in'}</button>
      <button type="button" className="btn text wide" onClick={() => { setStep('email'); setCode(''); setErr(''); }}>Use a different email</button>
    </form>
  );
}
