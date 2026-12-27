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
      <p>Cafify counts visits to see what works. No adverts, nothing shared. <Link to="/privacy">Privacy</Link></p>
      <div><button className="btn quiet small" onClick={() => close(true)}>Don’t count me</button><button className="btn quiet small" onClick={() => close(false)}>Fine</button></div>
    </aside>
  );
}
