import { useEffect, useState } from 'react';
import { track } from '../lib/stats.js';

let saved = null;
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    saved = e;
    window.dispatchEvent(new Event('cafify-install'));
  });
}
export const isInstalled = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export default function Install({ onDismiss }) {
  const [ready, setReady] = useState(!!saved);
  useEffect(() => {
    const f = () => setReady(true);
    window.addEventListener('cafify-install', f);
    return () => window.removeEventListener('cafify-install', f);
  }, []);
  if (isInstalled() || (!ready && !isIOS())) return null;
  return (
    <section className="note">
      <div>
        <h3>Keep Cafify on your home screen</h3>
        <p>{ready ? 'It opens straight to your day, and works offline.' : 'In Safari, tap Share, then Add to Home Screen. Reminders on iPhone need this step.'}</p>
      </div>
      <div className="note-act">
        {ready && <button className="btn main small" onClick={async () => { track('install_prompt'); saved?.prompt(); await saved?.userChoice; saved = null; setReady(false); }}>Add it</button>}
        {onDismiss && <button className="btn text small" onClick={onDismiss}>Not now</button>}
      </div>
    </section>
  );
}
