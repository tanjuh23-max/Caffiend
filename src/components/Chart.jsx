import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { levelAt, HOUR, MIN } from '../lib/caffeine.js';
import { clock } from '../lib/format.js';

// Yellow is your day, navy is your night, and they meet at bedtime.
// The dark shape is the caffeine in you. Whatever spills into the night turns yellow.
export default function Chart({ entries, now, bedtime, from, to, threshold, halfLife, height = 264, label, showNow = true }) {
  const id = useId().replace(/:/g, '');
  const box = useRef(null);
  const [w, setW] = useState(360);
  const [scrub, setScrub] = useState(null);

  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, e.contentRect.width)));
    ro.observe(box.current);
    return () => ro.disconnect();
  }, []);

  const H = height;
  const base = H - 32;
  const top = 56;
  const x = (t) => ((t - from) / (to - from)) * w;

  const { line, max } = useMemo(() => {
    const pts = [];
    const step = Math.max(4 * MIN, (to - from) / 220);
    let hi = 0;
    for (let t = from; t <= to + 1; t += step) {
      const mg = levelAt(entries, t, halfLife);
      hi = Math.max(hi, mg);
      pts.push([t, mg]);
    }
    return { line: pts, max: Math.max(hi * 1.12, threshold * 2.4) };
  }, [entries, from, to, halfLife, threshold]);

  const y = (mg) => base - (mg / max) * (base - top);
  const area = `M0,${base} ${line.map(([t, mg]) => `L${x(t).toFixed(1)},${y(mg).toFixed(1)}`).join(' ')} L${w},${base} Z`;
  const bx = Math.max(0, Math.min(w, x(bedtime)));
  const ty = y(threshold);

  const hours = [];
  const every = w < 480 ? 4 : w < 900 ? 3 : 2;
  const first = new Date(from);
  first.setMinutes(0, 0, 0);
  for (let t = first.getTime(); t <= to; t += HOUR) {
    const h = new Date(t).getHours();
    if (h % every === 0 && x(t) > 22 && x(t) < w - 22) hours.push(t);
  }

  const point = scrub ?? (showNow ? now : null);
  const pmg = point == null ? 0 : levelAt(entries, point, halfLife);
  const px = point == null ? 0 : x(point);
  const night = px > bx;
  const move = (e) => {
    const r = box.current.getBoundingClientRect();
    setScrub(from + (Math.max(0, Math.min(r.width, e.clientX - r.left)) / r.width) * (to - from));
  };
  const text = `${Math.round(pmg)} mg ${scrub ? clock(point) : 'now'}`;
  const tw = text.length * 7.6 + 20;
  const tx = Math.max(8, Math.min(w - tw - 8, px - tw / 2));

  return (
    <div className="chart" ref={box} style={{ height: H }}>
      <svg
        width={w} height={H} viewBox={`0 0 ${w} ${H}`} role="img" aria-label={label}
        onPointerDown={move} onPointerMove={(e) => (e.pointerType === 'mouse' || e.buttons) && move(e)}
        onPointerUp={(e) => e.pointerType !== 'mouse' && setScrub(null)} onPointerLeave={() => setScrub(null)} onPointerCancel={() => setScrub(null)}
      >
        <defs>
          <clipPath id={`d${id}`}><rect x="0" y="0" width={bx} height={H} /></clipPath>
          <clipPath id={`n${id}`}><rect x={bx} y="0" width={Math.max(0, w - bx)} height={H} /></clipPath>
          <clipPath id={`a${id}`}><path d={area} /></clipPath>
        </defs>
        <g clipPath={`url(#d${id})`}>
          <rect width={w} height={H} className="day" />
          <path d={area} className="on-day" />
          <line x1="0" x2={w} y1={ty} y2={ty} className="limit ink" />
          <text x="10" y={ty - 7} className="tick ink">{threshold} mg</text>
          <g clipPath={`url(#a${id})`}><line x1="0" x2={w} y1={ty} y2={ty} className="limit pale" /><text x="10" y={ty - 7} className="tick pale">{threshold} mg</text></g>
        </g>
        <g clipPath={`url(#n${id})`}>
          <rect width={w} height={H} className="night" />
          <path d={area} className="on-night" />
          <line x1="0" x2={w} y1={ty} y2={ty} className="limit pale" />
          <g clipPath={`url(#a${id})`}><line x1="0" x2={w} y1={ty} y2={ty} className="limit ink" /></g>
        </g>
        {hours.map((t) => (
          <text key={t} x={x(t)} y={H - 12} textAnchor="middle" className={x(t) > bx ? 'tick pale' : 'tick ink'}>
            {new Date(t).toLocaleTimeString([], { hour: 'numeric' }).replace(':00', '')}
          </text>
        ))}
        {bx < w - 44 && <text x={bx + 12} y="26" className="bed">Bed</text>}
        {bx < w - 44 && <text x={bx + 12} y="42" className="bed soft">{clock(bedtime)}</text>}
        {point != null && (
          <g>
            <line x1={px} x2={px} y1="32" y2={base} className={night ? 'mark pale' : 'mark ink'} />
            <circle cx={px} cy={y(pmg)} r="6" className={night ? 'dot-night' : 'dot-day'} />
            <rect x={tx} y="8" width={tw} height="26" rx="6" className="tag" />
            <text x={tx + tw / 2} y="26" textAnchor="middle" className="tag-text">{text}</text>
          </g>
        )}
      </svg>
    </div>
  );
}
