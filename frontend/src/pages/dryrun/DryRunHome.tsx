import { Check as Tick, ChevronRight, Play, Search, Shuffle } from 'lucide-react';
import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Button, Empty, Progress } from '../../components/ui';
import { inSheet, QUESTIONS, search, sections, useSeen, type Question } from '../../dryrun/sheet';
import { pct, plural } from '../../lib/format';

const CONCEPTS = ['Two pointers', 'Sliding window', 'Binary search', 'Linked list', 'Recursion', 'Stack', 'Heap', 'Tree', 'BFS', 'DFS', 'Topological sort', 'Union find', 'Trie', 'Knapsack', 'Dynamic programming'];
const MAX = 60;

export default function DryRunHome() {
  const [params, setParams] = useSearchParams();
  const [text, setText] = useState(params.get('q') ?? '');
  const navigate = useNavigate();
  const seen = useSeen();
  const q = useDeferredValue(text.trim());
  const found = useMemo(() => search(q), [q]);
  useEffect(() => { setParams(q ? { q } : {}, { replace: true, preventScrollReset: true }); }, [q, setParams]);
  const surprise = () => {
    const left = QUESTIONS.filter((x) => !seen.has(x.slug));
    const list = left.length ? left : QUESTIONS;
    navigate(`/dry-run/${list[Math.floor(Math.random() * list.length)]!.slug}`);
  };
  return (
    <div className="container page">
      <header className="dr-hero">
        <Blocks />
        <h1>Dry Run</h1>
        <p>Watch any question solve itself, one step at a time. All {inSheet} questions of Striver’s A2Z sheet and {QUESTIONS.length - inSheet} more, each with an example you can change.</p>
        <form className="search-box" role="search" onSubmit={(e) => { e.preventDefault(); if (found[0]) navigate(`/dry-run/${found[0].slug}`); }}>
          <Search size={18} />
          <input className="input" type="search" value={text} maxLength={80} onChange={(e) => setText(e.target.value)} placeholder="LeetCode number, title or concept" aria-label="Find a question by number, title or concept" />
        </form>
        <div className="dr-concepts">{CONCEPTS.map((c) => <button key={c} type="button" className="chip" aria-pressed={text.trim().toLowerCase() === c.toLowerCase()} onClick={() => setText(text === c ? '' : c)}>{c}</button>)}</div>
      </header>

      {q ? (
        <section aria-live="polite">
          <h2 className="dr-found">{found.length ? `${plural(found.length, 'question')} for “${q}”` : ''}</h2>
          {found.length ? <Rows list={found.slice(0, MAX)} seen={seen} withSection /> : (
            <Empty icon={<Search size={28} />} title={`Nothing found for “${q}”`}>Try a word from the title, a LeetCode number such as 42, or a concept such as sliding window.</Empty>
          )}
          {found.length > MAX && <p className="small muted dr-found">These are the best {MAX}. Add a word to see fewer.</p>}
        </section>
      ) : (
        <>
          <div className="row-between dr-found"><h2>{seen.size ? `${plural(seen.size, 'question')} watched to the end` : 'In the order of the sheet'}</h2><Button size="sm" onClick={surprise}><Shuffle size={14} /> Surprise me</Button></div>
          {sections.map((s, i) => <Section key={s.name} name={s.name} list={s.questions} seen={seen} first={i === 0 && !seen.size} />)}
        </>
      )}
    </div>
  );
}

function Section({ name, list, seen, first }: { name: string; list: Question[]; seen: Set<string>; first: boolean }) {
  const [open, setOpen] = useState(first);
  const done = list.filter((x) => seen.has(x.slug)).length;
  const subs = [...new Set(list.map((x) => x.sub))];
  return (
    <section className={`acc ${open ? 'open' : ''}`}>
      <button type="button" className="acc-head" aria-expanded={open} onClick={() => setOpen(!open)}>
        <ChevronRight size={17} className="acc-chevron" />
        <span className="acc-title">{name}</span>
        <span className="acc-meta"><Progress value={pct(done, list.length)} label={`${name} watched`} tone={done === list.length ? 'success' : undefined} /><span className="acc-count">{done} / {list.length}</span></span>
      </button>
      {open && <div className="acc-content dr-section">{subs.map((sub) => <div key={sub}>{subs.length > 1 && <h3>{sub}</h3>}<Rows list={list.filter((x) => x.sub === sub)} seen={seen} /></div>)}</div>}
    </section>
  );
}

function Rows({ list, seen, withSection }: { list: Question[]; seen: Set<string>; withSection?: boolean }) {
  return (
    <ul className="dr-rows">
      {list.map((x) => (
        <li key={x.slug}>
          <Link to={`/dry-run/${x.slug}`}>
            <span className={`dr-go ${seen.has(x.slug) ? 'done' : ''}`}>{seen.has(x.slug) ? <Tick size={14} aria-label="watched" /> : <Play size={13} />}</span>
            <span className="grow">{x.title}{withSection && <small>{x.section}</small>}</span>
            {x.number && !x.similar && <span className="dr-number mono">{x.number}</span>}
            <span className={`dr-level ${x.level.toLowerCase()}`}>{x.level}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Bars that sort themselves, drawn with CSS only. */
function Blocks() {
  return <div className="dr-blocks" aria-hidden="true">{[3, 1, 4, 2, 5].map((h, i) => <i key={h} style={{ '--h': h, '--from': i, '--to': h - 1 } as React.CSSProperties} />)}</div>;
}
