import { X } from 'lucide-react';
import { useId, useLayoutEffect, useRef, type ReactNode } from 'react';

/**
 * A small window over the page. It is the browser's own modal dialog: it keeps the focus inside, closes on Escape and
 * gives the focus back afterwards.
 */
export function Window({ title, onClose, wide, children }: { title: string; onClose: () => void; wide?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    // Start in the first box to fill in, not on the close button.
    dialog.querySelector<HTMLElement>('.modal-body input:not([type="file"])')?.focus();
    return () => dialog.close();
  }, []);
  return (
    <dialog ref={ref} className={`modal ${wide ? 'modal-wide' : ''}`} aria-labelledby={id} onCancel={(e) => { e.preventDefault(); onClose(); }} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="win-bar">
        <button type="button" className="win-dot" aria-label="Close" onClick={onClose}><X size={9} strokeWidth={3.5} /></button>
        <span className="win-dot" /><span className="win-dot" />
        <b id={id}>{title}</b>
      </div>
      <div className="modal-body">{children}</div>
    </dialog>
  );
}
