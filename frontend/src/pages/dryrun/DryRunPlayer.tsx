import { ArrowLeft, ChevronLeft, ChevronRight, ExternalLink, Pause, Play, RotateCcw, SkipBack, SkipForward } from 'lucide-react';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Button, Chips, Empty, Field, Skeleton } from '../../components/ui';
import type { Json } from '../../dryrun/engine';
import { asText, parse, play, type Recording } from '../../dryrun/play';
import { EXTRA, markSeen, QUESTIONS } from '../../dryrun/sheet';
import { Note, Stage } from '../../dryrun/Views';

const SHEET = 'https://takeuforward.org/prep-hub/strivers-a2z-dsa-sheet';
type Speed = '0.5' | '1' | '2';
type Shown = { slug: string; rec?: Recording; error?: string };

export default function DryRunPlayer() {
  const { slug = '' } = useParams();
  const i = QUESTIONS.findIndex((x) => x.slug === slug), q = QUESTIONS[i];
  if (!q) return <div className="container page"><Empty title="This question is not here">It may have been renamed. <Link className="link" to="/dry-run">Search all questions</Link></Empty></div>;
  return <Player key={slug} index={i} />;
}

function Player({ index }: { index: number }) {
  const q = QUESTIONS[index]!, before = QUESTIONS[index - 1], after = QUESTIONS[index + 1];
  const [input, setInput] = useState<Record<string, Json> | null>(null);
  const [shown, setShown] = useState<Shown>({ slug: '' });
  const [busy, setBusy] = useState(true);
  useEffect(() => { document.title = `${q.title} · Dry Run`; }, [q]);
  useEffect(() => {
    const stop = new AbortController();
    setBusy(true);
    play(q, input, stop.signal).then(
      (rec) => { setShown({ slug: q.slug, rec }); setBusy(false); },
      // With a wrong example of your own the last good recording stays on the screen.
      (e: Error) => { if (e.name !== 'AbortError') { setShown((s) => ({ ...s, error: e.message })); setBusy(false); } },
    );
    return () => stop.abort();
  }, [q, input]);
  const { rec, error } = shown;
  return (
    <div className="container page dr-page">
      <Link to="/dry-run" className="btn btn-ghost btn-sm dr-back"><ArrowLeft size={15} /> All questions</Link>
      <div className="page-header">
        <div>
          <h1>{q.title}</h1>
          <p>{q.section}{q.sub && q.section !== EXTRA ? `, ${q.sub}` : ''}{q.number && !q.similar ? `, LeetCode ${q.number}` : ''}</p>
        </div>
        <div className="row">
          {q.lc && <a className="btn btn-sm" href={`https://leetcode.com/problems/${q.lc}/`} target="_blank" rel="noopener noreferrer">{q.similar ? `Similar on LeetCode: ${q.number}` : 'Solve on LeetCode'} <ExternalLink size={13} /></a>}
          {q.section !== EXTRA && <a className="btn btn-sm" href={SHEET} target="_blank" rel="noopener noreferrer">Striver’s sheet <ExternalLink size={13} /></a>}
        </div>
      </div>

      {rec ? <Screen key={JSON.stringify(rec.input)} rec={rec} slug={q.slug} /> : error ? <div className="alert alert-danger" role="alert">{error}</div> : <Skeleton height={420} style={{ borderRadius: 24 }} />}

      {rec && (
        <div className="dr-below">
          <section className="card">
            <h2>The idea</h2>
            <p className="dr-idea"><Note text={rec.idea} /></p>
            <dl className="dr-cost"><div><dt>Time</dt><dd>{rec.time}</dd></div><div><dt>Memory</dt><dd>{rec.space}</dd></div></dl>
          </section>
          <OwnExample rec={rec} busy={busy} error={error} onRun={setInput} />
        </div>
      )}

      <nav className="dr-around" aria-label="Other questions">
        {before ? <Link to={`/dry-run/${before.slug}`}><ChevronLeft size={18} /><span><small>Before</small>{before.title}</span></Link> : <span />}
        {after && <Link to={`/dry-run/${after.slug}`}><span><small>Next</small>{after.title}</span><ChevronRight size={18} /></Link>}
      </nav>
    </div>
  );
}

/** The stage with its controls. Space plays, the arrow keys go step by step. */
function Screen({ rec, slug }: { rec: Recording; slug: string }) {
  const last = rec.frames.length - 1;
  const [at, setAt] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<Speed>('1');
  const stage = useRef<HTMLDivElement>(null);
  const frame = rec.frames[at]!;
  const go = (n: number) => { setPlaying(false); setAt(Math.min(last, Math.max(0, n))); };
  const toggle = () => {
    if (at === last) setAt(0);
    setPlaying(at === last || !playing);
    // A phone has no room for the title and the picture at once.
    if (!playing && window.matchMedia('(max-width: 640px)').matches) stage.current?.closest('.dr-player')?.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };

  // Long sentences stay longer, so there is time to read them.
  useEffect(() => {
    if (!playing) return;
    const t = window.setTimeout(() => { setAt(at + 1); if (at + 1 >= last) setPlaying(false); }, (900 + frame.note.length * 26) / Number(speed));
    return () => window.clearTimeout(t);
  }, [playing, at, last, speed, frame]);
  useEffect(() => { if (at === last) markSeen(slug); }, [at, last, slug]);

  // Wide tables scroll by themselves to the place where something happens.
  useEffect(() => {
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    stage.current?.querySelectorAll<HTMLElement>('.dr-scroll').forEach((box) => {
      const mark = box.querySelector('[data-tone="hot"]') ?? box.querySelector('[data-tone="ok"]');
      if (!mark || (box.scrollWidth <= box.clientWidth && box.scrollHeight <= box.clientHeight)) return;
      const m = mark.getBoundingClientRect(), b = box.getBoundingClientRect();
      if (m.left < b.left + 30 || m.right > b.right - 30 || m.top < b.top || m.bottom > b.bottom) {
        box.scrollTo({ left: box.scrollLeft + m.left - b.left - b.width / 2, top: box.scrollTop + m.top - b.top - b.height / 2, behavior: smooth ? 'smooth' : 'auto' });
      }
    });
  }, [at]);

  const keys = useRef({ go, toggle, at, last });
  keys.current = { go, toggle, at, last };
  useEffect(() => {
    const press = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement, k = keys.current;
      if (e.ctrlKey || e.metaKey || e.altKey || el.closest('input, textarea, select, dialog')) return;
      if (e.key === ' ' && !el.closest('button, a')) k.toggle();
      else if (e.key === 'ArrowRight') k.go(k.at + 1);
      else if (e.key === 'ArrowLeft') k.go(k.at - 1);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  }, []);

  return (
    <section className="dr-player" aria-label="Step by step">
      <p className="dr-given"><b>Example</b>{Object.entries(rec.input).map(([k, v]) => <span key={k}><i>{k} =</i> {short(v)}</span>)}</p>
      <div className="dr-stage" ref={stage}><Stage frames={rec.frames} at={at} /></div>
      <div className="dr-note" aria-live={playing ? 'off' : 'polite'}>
        <p key={at}><Note text={frame.note} /></p>
        {at === last && <p className="dr-answer"><small>Answer</small><b>{short(rec.answer, 400)}</b></p>}
      </div>
      <div className="dr-controls">
        <input type="range" min={0} max={last} value={at} onChange={(e) => go(Number(e.target.value))} aria-label="Step" aria-valuetext={`Step ${at + 1} of ${last + 1}`} style={{ '--done': `${(at / Math.max(1, last)) * 100}%` } as React.CSSProperties} />
        <span className="dr-step">{at + 1} / {last + 1}</span>
        <div className="dr-buttons">
          <Button variant="ghost" onClick={() => go(0)} disabled={at === 0} aria-label="Back to the start" className="btn-icon dr-end"><SkipBack size={17} /></Button>
          <Button onClick={() => go(at - 1)} disabled={at === 0} aria-label="One step back" className="btn-icon"><ChevronLeft size={19} /></Button>
          <Button variant="primary" onClick={toggle} className="dr-play">{playing ? <><Pause size={17} /><span>Pause</span></> : at === last ? <><RotateCcw size={16} /><span>Again</span></> : <><Play size={17} /><span>Play</span></>}</Button>
          <Button onClick={() => go(at + 1)} disabled={at === last} aria-label="One step forward" className="btn-icon"><ChevronRight size={19} /></Button>
          <Button variant="ghost" onClick={() => go(last)} disabled={at === last} aria-label="To the end" className="btn-icon dr-end"><SkipForward size={17} /></Button>
        </div>
        <Chips<Speed> label="Speed" value={speed} onChange={setSpeed} options={[{ value: '0.5', label: 'Slow' }, { value: '1', label: 'Normal' }, { value: '2', label: 'Fast' }]} />
      </div>
    </section>
  );
}

const short = (v: Json, max = 160) => { const s = typeof v === 'string' ? `"${v}"` : asText(v); return s.length > max ? `${s.slice(0, max)}…` : s; };

function OwnExample({ rec, busy, error, onRun }: { rec: Recording; busy: boolean; error?: string; onRun: (v: Record<string, Json> | null) => void }) {
  const id = useId();
  const fields = Object.keys(rec.example);
  const [text, setText] = useState(() => Object.fromEntries(fields.map((k) => [k, asText(rec.example[k]!)])));
  const [wrong, setWrong] = useState<Record<string, string>>({});
  const [own, setOwn] = useState(false);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const value: Record<string, Json> = {}, bad: Record<string, string> = {};
    for (const k of fields) { const r = parse(text[k]!, rec.example[k]!); if ('error' in r) bad[k] = r.error; else value[k] = r.value; }
    setWrong(bad);
    if (Object.keys(bad).length) return;
    setOwn(true); onRun(value);
    document.querySelector('.dr-player')?.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  const reset = () => { setText(Object.fromEntries(fields.map((k) => [k, asText(rec.example[k]!)]))); setWrong({}); setOwn(false); onRun(null); };
  return (
    <form className="card stack" onSubmit={submit} aria-labelledby={id}>
      <h2 id={id}>Your own example</h2>
      {fields.map((k) => (
        <Field key={k} label={k} error={wrong[k]}>
          {asText(rec.example[k]!).length > 60 ? <textarea className="textarea mono" rows={3} spellCheck={false} value={text[k]} onChange={(e) => setText({ ...text, [k]: e.target.value })} />
            : <input className="input mono" spellCheck={false} autoComplete="off" value={text[k]} onChange={(e) => setText({ ...text, [k]: e.target.value })} />}
        </Field>
      ))}
      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      <div className="row"><Button type="submit" variant="primary" loading={busy && own}>Watch this</Button>{own && <Button variant="ghost" onClick={reset}>Back to the first example</Button>}</div>
    </form>
  );
}
