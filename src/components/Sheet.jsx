import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

export default function Sheet({ title, onClose, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const d = ref.current;
    if (!d.open) d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog ref={ref} className="sheet" aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => e.target === ref.current && onClose()}>
      <div className="sheet-in">
        <header><h2>{title}</h2><button className="icon-btn" onClick={onClose} aria-label="Close"><X size={20} strokeWidth={1.75} /></button></header>
        {children}
      </div>
    </dialog>
  );
}
