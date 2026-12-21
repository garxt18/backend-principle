import type { ReactNode } from 'react';

/** Section heading: a small line icon, then the name in the tall slanted serif. */
export function Heading({ icon, title, side }: { icon: ReactNode; title: string; side?: ReactNode }) {
  return <div className="heading"><h2 className="serif">{icon}{title}</h2>{side}</div>;
}

/** A row that keeps moving. The second half is a copy, so the end joins the beginning. */
export function Marquee({ children }: { children: ReactNode }) {
  return <div className="marquee"><div>{children}</div><div aria-hidden="true">{children}</div></div>;
}
