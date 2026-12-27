import { lazy, Suspense } from 'react';
import { Link, Outlet, Route, Routes } from 'react-router-dom';
import { StoreProvider } from './lib/store.jsx';
import { AppShell, RouteWatcher, SiteFooter, SiteHeader } from './components/Shell.jsx';
import VisitNotice from './components/VisitNotice.jsx';
import Today from './pages/Today.jsx';
import Log from './pages/Log.jsx';
import History from './pages/History.jsx';
import Settings from './pages/Settings.jsx';
import Pro from './pages/Pro.jsx';
import Landing from './pages/Landing.jsx';
import Drinks from './pages/Drinks.jsx';
import Drink from './pages/Drink.jsx';
import { Privacy, Terms } from './pages/Legal.jsx';

const Scanner = lazy(() => import('./pages/Scanner.jsx'));

export const NotFound = () => <div className="page"><h1>That page isn’t here</h1><p className="lead">The link may be old, or mistyped.</p><Link to="/app" className="btn main">Go to today</Link></div>;
const Site = () => <div className="site"><SiteHeader /><main id="main" tabIndex={-1}><Outlet /></main><SiteFooter /></div>;

export default function App() {
  return (
    <StoreProvider>
      <RouteWatcher />
      <Suspense fallback={null}>
        <Routes>
          <Route element={<Site />}>
            <Route path="/" element={<Landing />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/terms" element={<Terms />} />
          </Route>
          <Route element={<AppShell />}>
            <Route path="/app" element={<Today />} />
            <Route path="/log" element={<Log />} />
            <Route path="/scanner" element={<Scanner />} />
            <Route path="/history" element={<History />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/pro" element={<Pro />} />
            <Route path="/caffeine" element={<Drinks />} />
            <Route path="/caffeine/:id" element={<Drink />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </Suspense>
      <VisitNotice />
    </StoreProvider>
  );
}
