import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Empty, ErrorState, Skeleton } from '../../components/ui';
import { api } from '../../lib/api';
import { plural } from '../../lib/format';
import type { SearchResult } from '../../lib/types';

/** Finds a word in every file of the project. The text is kept in the address, so going back keeps the results. */
export function ProjectSearch({ projectId }: { projectId: string }) {
  const [params, setParams] = useSearchParams();
  const [text, setText] = useState(params.get('q') ?? '');
  const q = (params.get('q') ?? '').trim();
  useEffect(() => {
    const t = window.setTimeout(() => setParams((old) => {
      const p = new URLSearchParams(old);
      if (text.trim()) p.set('q', text.trim()); else p.delete('q');
      return p;
    }, { replace: true, preventScrollReset: true }), 250);
    return () => window.clearTimeout(t);
  }, [text, setParams]);
  const result = useQuery({
    queryKey: ['lab', 'search', projectId, q],
    queryFn: () => api<SearchResult>(`/api/lab/projects/${projectId}/search?q=${encodeURIComponent(q)}`),
    enabled: q.length >= 2, placeholderData: keepPreviousData,
  });
  const r = q.length >= 2 ? result.data : undefined;
  return (
    <>
      <div className="search-box">
        <Search size={18} />
        <input className="input" type="search" autoFocus maxLength={200} value={text} onChange={(e) => setText(e.target.value)} placeholder="Search every file: a function, a table, a text on a button…" aria-label="Search this project" />
      </div>
      {q.length < 2 ? <Empty icon={<Search size={28} />} title="What are you looking for?">Type at least 2 letters. Upper and lower case make no difference.</Empty>
        : result.error ? <ErrorState error={result.error} />
        : !r ? <Skeleton height={120} />
        : r.files === 0 ? <Empty title={`“${q}” is not in this project`}>Check the spelling, or try a shorter part of the word.</Empty> : (
          <div className="hits">
            <p className="small muted" role="status">{plural(r.matches, 'match').replace('matchs', 'matches')} in {plural(r.files, 'file')}{r.cut && ' (only the first ones of each file are shown)'}</p>
            {r.results.map((f) => (
              <section key={f.id} className="hit">
                <header><Link className="mono" to={`/playground/s/${f.id}`}><Marked text={f.path} q={q} /></Link><span className="badge">{f.layerLabel}</span></header>
                {f.matches.map((m) => (
                  <Link key={m.line} to={`/playground/s/${f.id}?line=${m.line}`} className="hit-line"><span>{m.line}</span><span><Marked text={m.text} q={q} /></span></Link>
                ))}
              </section>
            ))}
          </div>
        )}
    </>
  );
}

function Marked({ text, q }: { text: string; q: string }) {
  const at = text.toLowerCase().indexOf(q.toLowerCase());
  if (at < 0) return <>{text}</>;
  return <>{text.slice(0, at)}<mark>{text.slice(at, at + q.length)}</mark>{text.slice(at + q.length)}</>;
}
