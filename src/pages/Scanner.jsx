import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import EntrySheet from '../components/EntrySheet.jsx';
import { useStore } from '../lib/store.jsx';
import { track } from '../lib/stats.js';

export default function Scanner() {
  const { isPro } = useStore();
  const nav = useNavigate();
  const [state, setState] = useState('idle');
  const [picked, setPicked] = useState(null);
  const cam = useRef(null);

  const stop = useCallback(async () => {
    const c = cam.current;
    cam.current = null;
    if (c?.isScanning) await c.stop().catch(() => {});
  }, []);
  useEffect(() => () => { stop(); }, [stop]);

  const start = async () => {
    setState('scanning');
    try {
      const { Html5Qrcode, Html5QrcodeSupportedFormats: F } = await import('html5-qrcode');
      const c = new Html5Qrcode('reader', { formatsToSupport: [F.EAN_13, F.EAN_8, F.UPC_A, F.UPC_E], verbose: false });
      cam.current = c;
      let done = false;
      await c.start({ facingMode: 'environment' }, { fps: 10, qrbox: { width: 260, height: 130 } }, async (code) => {
        if (done) return;
        done = true;
        await stop();
        setState('looking');
        const { lookupBarcode } = await import('../lib/barcode.js');
        const r = await lookupBarcode(code);
        track('barcode_scan', { success: !!r.found });
        if (r.found) setPicked({ name: [r.brand, r.name].filter(Boolean).join(' '), mg: r.caffeine ?? '', size: r.size ?? '' });
        setState(r.found ? 'idle' : 'missing');
      }, () => {});
    } catch {
      cam.current = null;
      setState('denied');
    }
  };

  if (!isPro) {
    return <div className="page"><h1>Scan a barcode</h1><p className="lead">Point your camera at a can or bottle and Cafify fills in the caffeine. It’s part of Pro, £9.99 once.</p><Link to="/pro" className="btn main wide">See Pro</Link><Link to="/log" className="btn text wide">Search for the drink instead</Link></div>;
  }
  return (
    <div className="page">
      <h1>Scan a barcode</h1>
      <div id="reader" className="reader" hidden={state !== 'scanning'} />
      <p className="lead" role="status">{{ idle: 'Point your camera at the barcode on a can or bottle.', scanning: 'Hold steady, with the barcode inside the box.', looking: 'Looking it up', missing: 'We don’t have that barcode. Search for the drink, or type in the caffeine from the label.', denied: 'The camera didn’t start. Allow camera access for Cafify in your phone or browser settings, then try again.' }[state]}</p>
      {state !== 'scanning' && state !== 'looking' && <button className="btn main wide" onClick={start}>{state === 'idle' ? 'Start the camera' : 'Try again'}</button>}
      <Link to="/log" className="btn text wide">Search instead</Link>
      {picked && <EntrySheet drink={picked} onClose={() => setPicked(null)} onSaved={() => nav('/app')} />}
    </div>
  );
}
