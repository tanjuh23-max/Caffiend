import { useState } from 'react';
import { Link } from 'react-router-dom';
import { setStatsOff } from '../lib/stats.js';

const KEY = 'cafify_notice';
export default function VisitNotice() {
  const [open, setOpen] = useState(() => localStorage.getItem(KEY) !== '1');
  if (!open) return null;
  const close = (off) => {
    if (off) setStatsOff(true);
    localStorage.setItem(KEY, '1');
    setOpen(false);
  };
  return (
    <aside className="notice" aria-label="Visit counting">
      <p>We count visits, with no ads or sharing. <Link to="/privacy">Privacy</Link></p>
      <div><button className="btn text small" onClick={() => close(true)}>Turn off</button><button className="btn quiet small" onClick={() => close(false)}>OK</button></div>
    </aside>
  );
}
