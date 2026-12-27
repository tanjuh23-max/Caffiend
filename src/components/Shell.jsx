import { useEffect } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { CalendarDays, Clock, Coffee, Plus, SlidersHorizontal } from 'lucide-react';
import { Wordmark } from './Mark.jsx';
import { track, trackSession } from '../lib/stats.js';

const ico = { size: 20, strokeWidth: 1.75, 'aria-hidden': true };

export function AppShell() {
  return (
    <div className="app">
      <a className="skip" href="#main">Skip to content</a>
      <nav className="bar" aria-label="Main">
        <Link to="/" className="bar-home" aria-label="Cafify home"><Wordmark /></Link>
        <NavLink to="/app"><Clock {...ico} />Today</NavLink>
        <NavLink to="/caffeine"><Coffee {...ico} />Drinks</NavLink>
        <NavLink to="/log" className="bar-log"><Plus {...ico} />Log</NavLink>
        <NavLink to="/history"><CalendarDays {...ico} />History</NavLink>
        <NavLink to="/settings"><SlidersHorizontal {...ico} />You</NavLink>
      </nav>
      <main id="main" tabIndex={-1}><Outlet /></main>
    </div>
  );
}

export function SiteHeader() {
  return (
    <header className="site-head">
      <a className="skip" href="#main">Skip to content</a>
      <Link to="/" aria-label="Cafify home"><Wordmark /></Link>
      <nav aria-label="Main"><Link to="/caffeine">Drinks</Link><Link to="/pro">Pro</Link><Link to="/app" className="btn main small">Open the app</Link></nav>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="site-foot">
      <Wordmark />
      <nav aria-label="Footer"><Link to="/caffeine">Drinks</Link><a href="/blog/caffeine-half-life.html">How caffeine clears</a><Link to="/pro">Pro</Link><Link to="/privacy">Privacy</Link><Link to="/terms">Terms</Link></nav>
      <p>Cafify gives estimates, not medical advice. Ask a doctor or midwife if caffeine affects your health.</p>
    </footer>
  );
}

const NAMES = { '/': 'landing', '/app': 'app', '/log': 'log', '/history': 'history', '/settings': 'settings', '/pro': 'pro', '/caffeine': 'drinks' };
const TITLES = { '/': 'Cafify: when will your coffee let you sleep?', '/app': 'Today', '/log': 'Log a drink', '/scanner': 'Scan a barcode', '/history': 'History', '/settings': 'You', '/pro': 'Cafify Pro', '/privacy': 'Privacy', '/terms': 'Terms', '/caffeine': 'Caffeine in drinks' };
export function RouteWatcher() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
    const t = TITLES[pathname];
    if (t) document.title = pathname === '/' ? t : `${t} | Cafify`;
    trackSession();
    track('page_view', { page: NAMES[pathname] ?? (pathname.startsWith('/caffeine/') ? 'drink' : pathname.slice(1, 30)) });
  }, [pathname]);
  return null;
}
