import { ArrowUpRight, Play, Search } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Heading } from '../../components/site/bits';
import { QUESTIONS, useSeen } from '../../dryrun/sheet';

/** A sort that never stops, next to the questions that come next in the sheet. */
export default function DryRunTeaser() {
  const navigate = useNavigate();
  const seen = useSeen();
  const [text, setText] = useState('');
  const next = QUESTIONS.filter((q) => q.number && !q.similar && !seen.has(q.slug)).slice(0, 4);
  return (
    <section id="dry-run" className="section reveal">
      <Heading icon={<Play size={24} />} title="Dry Run" side={<Link className="side-link" to="/dry-run">All {QUESTIONS.length} questions <ArrowUpRight size={15} /></Link>} />
      <div className="teaser">
        <Sorting />
        <div className="teaser-side">
          <p className="muted">Watch a question solve itself, one step at a time, with your own example.</p>
          <form className="input-with-icon" role="search" onSubmit={(e) => { e.preventDefault(); navigate(`/dry-run${text.trim() ? `?q=${encodeURIComponent(text.trim())}` : ''}`); }}>
            <Search size={16} />
            <input className="input" type="search" maxLength={80} value={text} onChange={(e) => setText(e.target.value)} placeholder="LeetCode number, title or concept" aria-label="Find a question" />
          </form>
          <ul>
            {next.map((q) => <li key={q.slug}><Link to={`/dry-run/${q.slug}`}><span className="truncate">{q.title}</span><small>{q.sub}</small><Play size={13} /></Link></li>)}
          </ul>
        </div>
      </div>
    </section>
  );
}

// ------------------------------------------------------------------------------------ the moving picture

const START = [5, 2, 8, 4, 9, 1, 6, 3, 7];
const CODE = ['for (int i = 0; i < n; i++)', '  for (int j = 0; j < n - i - 1; j++)', '    if (a[j] > a[j + 1])', '      swap(a, j, j + 1);'];
interface Step { order: number[]; j: number; line: number; done: number }

/** Every comparison and every swap of bubble sort, written down once and then played. */
function bubble(): Step[] {
  const a = [...START], steps: Step[] = [];
  for (let i = 0; i < a.length; i++) {
    for (let j = 0; j < a.length - i - 1; j++) {
      steps.push({ order: [...a], j, line: 2, done: i });
      if (a[j]! > a[j + 1]!) {
        [a[j], a[j + 1]] = [a[j + 1]!, a[j]!];
        steps.push({ order: [...a], j, line: 3, done: i });
      }
    }
  }
  for (let i = 0; i < 5; i++) steps.push({ order: [...a], j: -9, line: -1, done: a.length });
  return steps;
}

function Sorting() {
  const steps = useMemo(bubble, []);
  const [n, setN] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let timer = 0;
    // It only runs while somebody can see it.
    const seen = new IntersectionObserver(([entry]) => {
      window.clearInterval(timer);
      if (entry!.isIntersecting) timer = window.setInterval(() => !document.hidden && setN((v) => (v + 1) % steps.length), 480);
    });
    seen.observe(box.current!);
    return () => {
      window.clearInterval(timer);
      seen.disconnect();
    };
  }, [steps]);
  const s = steps[n]!;
  return (
    <div ref={box} className="window sorting" aria-hidden="true">
      <div className="win-bar"><span className="win-dot" /><span className="win-dot" /><span className="win-dot" /><b>BubbleSort.java</b></div>
      <div className="sorting-body">
        <div className="sorting-bars">
          {START.map((value) => {
            const at = s.order.indexOf(value);
            const tone = at >= s.order.length - s.done ? 'ok' : at === s.j || at === s.j + 1 ? 'hot' : '';
            return <i key={value} className={tone} style={{ height: `${value * 10 + 8}%`, transform: `translateX(${at * 100}%)` }}><b>{value}</b></i>;
          })}
        </div>
        <pre>{CODE.map((line, i) => <span key={line} className={i === s.line ? 'on' : ''}>{line}</span>)}</pre>
      </div>
    </div>
  );
}
