import { clsx } from 'clsx';
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Insights } from '../../../lib/types';

type Arch = Insights['architecture'];

/**
 * The project as stacked layers - browser, API, logic, data access, database, external services - with a line for
 * every connection. Click a box to light up everything it depends on and everything that depends on it; pick an
 * endpoint to follow one request from the page that calls it down to the table it touches.
 */
export function ArchitectureMap({ arch, endpoints, fileIds }: { arch: Arch; endpoints: Insights['endpoints']; fileIds: Map<string, string> }) {
  const wrap = useRef<HTMLDivElement>(null);
  const boxes = useRef(new Map<string, HTMLElement>());
  const [lines, setLines] = useState<{ key: string; d: string; kind: string; from: string; to: string }[]>([]);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [focus, setFocus] = useState<string | null>(null);

  const lit = useMemo(() => (focus ? connected(focus, arch.edges) : null), [focus, arch.edges]);

  const measure = useCallback(() => {
    const root = wrap.current;
    if (!root) return;
    const r = root.getBoundingClientRect();
    setSize({ w: root.scrollWidth, h: root.scrollHeight });
    const next: typeof lines = [];
    arch.edges.forEach((e, i) => {
      const a = boxes.current.get(e.from);
      const b = boxes.current.get(e.to);
      if (!a || !b) return;
      const ra = a.getBoundingClientRect();
      const rb = b.getBoundingClientRect();
      const ax = ra.left + ra.width / 2 - r.left + root.scrollLeft;
      const bx = rb.left + rb.width / 2 - r.left + root.scrollLeft;
      const down = rb.top >= ra.top;
      const ay = (down ? ra.bottom : ra.top) - r.top + root.scrollTop;
      const by = (down ? rb.top : rb.bottom) - r.top + root.scrollTop;
      const sameRow = Math.abs(ra.top - rb.top) < 4;
      const d = sameRow
        ? `M ${ax} ${ra.bottom - r.top} C ${ax} ${ra.bottom - r.top + 28}, ${bx} ${rb.bottom - r.top + 28}, ${bx} ${rb.bottom - r.top}`
        : `M ${ax} ${ay} C ${ax} ${(ay + by) / 2}, ${bx} ${(ay + by) / 2}, ${bx} ${by}`;
      next.push({ key: `${i}`, d, kind: e.kind, from: e.from, to: e.to });
    });
    setLines(next);
  }, [arch.edges]);

  useLayoutEffect(() => {
    measure();
    const settle = window.setTimeout(measure, 700); // after the tiers' entrance animation
    const ro = new ResizeObserver(measure);
    if (wrap.current) ro.observe(wrap.current);
    return () => {
      window.clearTimeout(settle);
      ro.disconnect();
    };
  }, [measure]);

  const followable = endpoints.filter((e) => arch.tiers.some((t) => t.nodes.some((n) => n.id === e.file)));

  if (arch.tiers.length === 0) {
    return <div className="card muted small">Nothing to draw yet: no code files were recognised in this project.</div>;
  }

  return (
    <div className="arch">
      <div className="arch-toolbar">
        <span className="small muted">Click a box to see what it connects to.</span>
        {followable.length > 0 && (
          <select className="select arch-follow" value={focus ?? ''} onChange={(e) => setFocus(e.target.value || null)} aria-label="Follow a request">
            <option value="">Follow a request…</option>
            {followable.map((e) => <option key={`${e.method}${e.path}${e.file}`} value={e.file}>{e.method} {e.path}</option>)}
          </select>
        )}
        {focus && <button className="btn btn-sm btn-ghost" onClick={() => setFocus(null)}>Clear</button>}
        <span className="arch-legend">
          <span className="lg lg-import">uses</span><span className="lg lg-http">HTTP call</span><span className="lg lg-sql">reads / writes</span><span className="lg lg-fk">foreign key</span>
        </span>
      </div>

      <div className={clsx('arch-stage', lit && 'has-focus')} ref={wrap}>
        <svg className="arch-lines" width={size.w} height={size.h} aria-hidden>
          {lines.map((l) => (
            <path key={l.key} d={l.d} className={clsx('arch-line', `k-${l.kind}`, lit && (lit.has(l.from) && lit.has(l.to) ? 'on' : 'off'))} />
          ))}
        </svg>
        {arch.tiers.map((tier, ti) => (
          <section key={tier.id} className={clsx('arch-tier', `t-${tier.id}`)} style={{ animationDelay: `${ti * 60}ms` }}>
            <header>
              <span className="arch-tier-num mono">{String(ti + 1).padStart(2, '0')}</span>
              <div>
                <strong>{tier.label}</strong>
                <span className="tiny subtle">{tier.about}</span>
              </div>
            </header>
            <div className="arch-nodes">
              {tier.nodes.map((n) => {
                return (
                  <button
                    key={n.id}
                    ref={(el) => { if (el) boxes.current.set(n.id, el); else boxes.current.delete(n.id); }}
                    className={clsx('arch-node', `n-${n.kind.toLowerCase()}`, focus === n.id && 'sel', lit && (lit.has(n.id) ? 'on' : 'off'))}
                    title={n.path ?? n.label}
                    onClick={() => setFocus(focus === n.id ? null : n.id)}
                  >
                    {n.label}
                  </button>
                );
              })}
            </div>
          </section>
        ))}
      </div>
      {focus && (() => {
        const id = fileIds.get(focus);
        return id ? <div className="arch-open"><span className="mono small">{focus}</span><Link className="btn btn-sm btn-primary" to={`/playground/s/${id}`}>Study this file</Link></div> : null;
      })()}
    </div>
  );
}

/** Everything reachable from the node going down (what it uses) plus everything going up (what uses it). */
function connected(start: string, edges: Arch['edges']) {
  const out = new Set([start]);
  const walk = (dir: 'down' | 'up') => {
    const queue = [start];
    const seen = new Set([start]);
    while (queue.length) {
      const cur = queue.shift()!;
      for (const e of edges) {
        const next = dir === 'down' ? (e.from === cur ? e.to : null) : e.to === cur ? e.from : null;
        if (next && !seen.has(next)) {
          seen.add(next);
          out.add(next);
          queue.push(next);
        }
      }
    }
  };
  walk('down');
  walk('up');
  return out;
}
