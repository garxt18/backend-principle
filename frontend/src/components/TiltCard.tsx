import { useRef, type MouseEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';

/**
 * A link card that leans a few degrees towards the pointer, for a light 3D feel. The tilt is skipped for
 * people who prefer reduced motion and on touch screens (no hover), where it would only get in the way.
 */
export function TiltCard({ to, state, className, children }: { to: string; state?: unknown; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLAnchorElement>(null);

  function move(e: MouseEvent<HTMLAnchorElement>) {
    const el = ref.current;
    if (!el || !window.matchMedia('(hover: hover)').matches || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    el.style.setProperty('--rx', `${(-y * 6).toFixed(2)}deg`);
    el.style.setProperty('--ry', `${(x * 8).toFixed(2)}deg`);
    el.style.setProperty('--mx', `${((x + 0.5) * 100).toFixed(1)}%`);
    el.style.setProperty('--my', `${((y + 0.5) * 100).toFixed(1)}%`);
  }

  function leave() {
    const el = ref.current;
    if (!el) return;
    el.style.setProperty('--rx', '0deg');
    el.style.setProperty('--ry', '0deg');
  }

  return (
    <Link ref={ref} to={to} state={state} className={className} onMouseMove={move} onMouseLeave={leave}>
      {children}
    </Link>
  );
}
