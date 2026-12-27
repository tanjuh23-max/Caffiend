import { useState } from 'react';
import { Link } from 'react-router-dom';
import SignIn from '../components/SignIn.jsx';
import { useStore } from '../lib/store.jsx';
import { track } from '../lib/stats.js';

const BUY = 'https://buy.stripe.com/8x27sK6cR6syfAe8M42Ji0a';

export default function Pro() {
  const { email, isPro, refreshAccount } = useStore();
  const [note, setNote] = useState('');
  const [open, setOpen] = useState(false);
  const check = async () => {
    setNote('Checking');
    const r = await refreshAccount();
    setNote(r ? '' : r === false ? `No payment found for ${email}. If you paid with another email, sign in with that one.` : 'Couldn’t check. Try again when you’re online.');
  };
  return (
    <div className="page">
      <h1>{isPro ? 'You have Pro' : 'Cafify Pro, £9.99 once'}</h1>
      <p className="lead">{isPro ? 'It’s yours for good. Sign in with the same email on any device.' : 'One payment, no subscription. Tracking, bedtime times and reminders stay free.'}</p>
      <table className="compare">
        <thead><tr><th scope="col"><span className="vh">Feature</span></th><th scope="col">Free</th><th scope="col">Pro</th></tr></thead>
        <tbody>
          {[['Drinks you can log', 'No limit', 'No limit'], ['Bedtime level and last-coffee time', 'Yes', 'Yes'], ['Reminders', 'Yes', 'Yes'], ['Barcode scanning', 'No', 'Yes'], ['History on screen', '7 days', 'All of it'], ['Backup and sync between devices', 'No', 'Yes']].map(([a, b, c]) => <tr key={a}><th scope="row">{a}</th><td>{b}</td><td>{c}</td></tr>)}
        </tbody>
      </table>
      {!isPro && (
        <>
          <a className="btn main wide" href={email ? `${BUY}?prefilled_email=${encodeURIComponent(email)}` : BUY} onClick={() => track('upgrade_click', { source: 'pro_page' })}>Buy Pro for £9.99</a>
          <section>
            <h2>Already paid?</h2>
            {email ? <><p className="soft pad">Signed in as {email}.</p><button className="btn quiet wide" onClick={check}>Check my payment</button>{note && <p className="soft pad" role="status">{note}</p>}</>
              : open ? <><p className="soft pad">Use the email you paid with. We’ll send a code, so nobody else can open your account.</p><SignIn onDone={() => setNote('')} /></>
              : <button className="btn quiet wide" onClick={() => setOpen(true)}>Sign in with your payment email</button>}
          </section>
        </>
      )}
      {isPro && <Link to="/app" className="btn main">Go to today</Link>}
    </div>
  );
}
