import type { SimpleIcon } from 'simple-icons';

/** The logo of a technology, drawn in the ink of the page instead of its own colours. */
export function Brand({ icon, size = 18 }: { icon: SimpleIcon; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={icon.path} /></svg>;
}
