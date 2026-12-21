import { useQuery } from '@tanstack/react-query';
import { clsx } from 'clsx';
import { ArrowLeft, ArrowLeftRight } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Empty, ErrorState, PageSkeleton, Skeleton } from '../../components/ui';
import { api } from '../../lib/api';
import { plural } from '../../lib/format';
import type { Comparison, FileDiff } from '../../lib/types';

const SIGN = { ADDED: '+', REMOVED: '−', CHANGED: '~' };
const WORD = { ADDED: 'new', REMOVED: 'removed', CHANGED: 'changed' };

/** Two versions of a project side by side: which files changed, and in each file which lines. */
export default function CompareProjects() {
  const { beforeId = '', afterId = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const base = `/api/lab/projects/${beforeId}/compare/${afterId}`;
  const result = useQuery({ queryKey: ['lab', 'compare', beforeId, afterId], queryFn: () => api<Comparison>(base), staleTime: Infinity });
  if (result.isPending) return <div className="container"><PageSkeleton /></div>;
  if (!result.data) return <div className="container page"><ErrorState error={result.error} /></div>;
  const c = result.data;
  const path = params.get('file') ?? c.changes.find((x) => x.change === 'CHANGED')?.path ?? c.changes[0]?.path;
  return (
    <div className="container page">
      <Link to="/#projects" className="small muted row" style={{ marginBottom: 12 }}><ArrowLeft size={14} /> All projects</Link>
      <div className="page-header">
        <div>
          <h1>What changed?</h1>
          <p>From <strong>{c.beforeName}</strong> to <strong>{c.afterName}</strong>: {plural(c.changes.length, 'file')} different, {plural(c.same, 'file')} the same, <span className="plus">+{c.linesAdded.toLocaleString()}</span> and <span className="minus">−{c.linesRemoved.toLocaleString()}</span> lines.</p>
        </div>
        <Link className="btn" to={`/playground/c/${afterId}/${beforeId}`}><ArrowLeftRight size={15} /> Swap</Link>
      </div>
      {!path ? <Empty title="Both versions are exactly the same" /> : (
        <div className="cmp">
          <nav className="cmp-files" aria-label="Changed files">
            {c.changes.map((f) => (
              <button key={f.path} type="button" className={clsx('cmp-file', f.path === path && 'on')} aria-current={f.path === path} onClick={() => setParams({ file: f.path }, { replace: true, preventScrollReset: true })}>
                <span className={clsx('cmp-mark', f.change)} title={WORD[f.change]}>{SIGN[f.change]}</span>
                <span className="mono">{f.path}</span>
                <span className="tiny nowrap">{f.added > 0 && <span className="plus">+{f.added}</span>} {f.removed > 0 && <span className="minus">−{f.removed}</span>}</span>
              </button>
            ))}
          </nav>
          <Diff key={path} url={`${base}/file?path=${encodeURIComponent(path)}`} path={path} />
        </div>
      )}
    </div>
  );
}

const AROUND = 3;

/** Unchanged stretches are folded away; a click on the fold shows them. */
function Diff({ url, path }: { url: string; path: string }) {
  const diff = useQuery({ queryKey: ['lab', 'diff', url], queryFn: () => api<FileDiff>(url), staleTime: Infinity });
  const [open, setOpen] = useState<Set<number>>(new Set());
  const parts = useMemo(() => {
    const lines = diff.data?.lines ?? [];
    const near = new Set<number>();
    lines.forEach((l, i) => { if (l.type !== 'SAME') for (let n = i - AROUND; n <= i + AROUND; n++) near.add(n); });
    const out: { start: number; fold: boolean; lines: FileDiff['lines'] }[] = [];
    lines.forEach((l, i) => {
      const fold = !near.has(i);
      const last = out[out.length - 1];
      if (last && last.fold === fold) last.lines.push(l);
      else out.push({ start: i, fold, lines: [l] });
    });
    return out;
  }, [diff.data]);
  return (
    <section className="diff">
      <header className="mono">{path}</header>
      {diff.isPending ? <Skeleton height={220} /> : diff.error ? <ErrorState error={diff.error} /> : (
        <div className="diff-body">
          {parts.map((p) => (p.fold && !open.has(p.start)
            ? <button key={p.start} type="button" className="diff-skip" onClick={() => setOpen(new Set(open).add(p.start))}>Show {plural(p.lines.length, 'unchanged line')}</button>
            : p.lines.map((l, i) => (
              <div key={p.start + i} className={clsx('diff-line', l.type)}><span>{l.before}</span><span>{l.after}</span><span>{l.type === 'ADDED' ? '+' : l.type === 'REMOVED' ? '−' : ''}</span><span>{l.text || ' '}</span></div>
            ))))}
        </div>
      )}
    </section>
  );
}
