import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowUpRight, Play } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { siLeetcode } from 'simple-icons';
import { Brand } from '../../components/site/Brand';
import { Heading } from '../../components/site/bits';
import { Button, Field } from '../../components/ui';
import { QUESTIONS } from '../../dryrun/sheet';
import { api, ApiError } from '../../lib/api';
import { plural } from '../../lib/format';
import { keys } from '../../lib/queries';
import { useToast } from '../../lib/toast';
import type { LeetCodeProfile } from '../../lib/types';

const DAY = 86_400_000;
const iso = (time: number) => new Date(time).toISOString().slice(0, 10);

/** Your public LeetCode profile, read again every two minutes while you look at it: a new submission lights up its dot. */
export default function LeetCode() {
  const profile = useQuery({
    queryKey: keys.leetcode,
    queryFn: async () => (await api<LeetCodeProfile | undefined>('/api/me/leetcode')) ?? null,
    refetchInterval: 120_000,
    refetchOnWindowFocus: true,
    staleTime: 60_000,
    retry: false,
  });
  const p = profile.data;
  return (
    <section id="leetcode" className="section reveal">
      <Heading icon={<Brand icon={siLeetcode} size={24} />} title="LeetCode activity"
        side={p && <a className="side-link" href={`https://leetcode.com/u/${encodeURIComponent(p.username)}/`} target="_blank" rel="noopener noreferrer">View profile <ArrowUpRight size={15} /></a>} />
      {p ? <Activity p={p} /> : p === null ? <Connect /> : profile.error ? <Unreachable error={profile.error} again={() => profile.refetch()} busy={profile.isFetching} /> : <Heat days={{}} waiting />}
    </section>
  );
}

// ------------------------------------------------------------------------------------ connecting

function Connect() {
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const link = useMutation({
    mutationFn: () => api<LeetCodeProfile>('/api/me/leetcode', { method: 'PUT', body: { username: name } }),
    onSuccess: (p) => qc.setQueryData(keys.leetcode, p),
  });
  const fieldError = link.error instanceof ApiError ? link.error.fieldErrors.username ?? link.error.message : link.error?.message;
  return (
    <div className="lc-connect">
      <Heat days={{}} />
      <form className="lc-form" onSubmit={(e) => { e.preventDefault(); link.mutate(); }}>
        <Field label="Your LeetCode name" error={fieldError} hint="The name in leetcode.com/u/name. Only what everybody can see there is read; no password.">
          <input className="input" required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} placeholder="name" autoCapitalize="off" autoComplete="off" spellCheck={false} />
        </Field>
        <Button type="submit" variant="primary" loading={link.isPending}>Connect LeetCode</Button>
      </form>
    </div>
  );
}

function Unreachable({ error, again, busy }: { error: Error; again: () => void; busy: boolean }) {
  return <div className="row-between lc-note"><span className="muted">{error.message}</span><span className="row"><Button size="sm" loading={busy} onClick={again}>Try again</Button><Disconnect /></span></div>;
}

function Disconnect() {
  const qc = useQueryClient();
  const toast = useToast();
  const unlink = useMutation({
    mutationFn: () => api('/api/me/leetcode', { method: 'DELETE' }),
    onSuccess: () => qc.setQueryData(keys.leetcode, null),
    onError: (e) => toast(e.message, 'error'),
  });
  return <button type="button" className="quiet-btn" onClick={() => unlink.mutate()}>Disconnect</button>;
}

// ------------------------------------------------------------------------------------ the numbers

function numbers(days: Record<string, number>) {
  const today = Math.floor(Date.now() / DAY) * DAY;
  let run = 0, longest = 0, active = 0, busiest = 0, total = 0, month = 0, before = 0;
  const weeks: number[] = [];
  for (let i = 364; i >= 0; i--) {
    const n = days[iso(today - i * DAY)] ?? 0;
    run = n ? run + 1 : 0;
    longest = Math.max(longest, run);
    active += n ? 1 : 0;
    busiest = Math.max(busiest, n);
    total += n;
    if (i < 30) month += n;
    else if (i < 60) before += n;
    const week = 51 - Math.floor(i / 7);
    if (week >= 0) weeks[week] = (weeks[week] ?? 0) + n;
  }
  return { longest, active, busiest, total, month, before, weeks };
}

function Activity({ p }: { p: LeetCodeProfile }) {
  const n = useMemo(() => numbers(p.days ?? {}), [p.days]);
  const change = n.before ? Math.round(((n.month - n.before) * 100) / n.before) : null;
  const parts = [['Easy', p.easy], ['Medium', p.medium], ['Hard', p.hard]] as const;
  return (
    <>
      <p className="under-heading"><b>{p.username}</b>’s proof of progress</p>
      {p.days ? (
        <>
          <dl className="stats">
            <Stat label="Longest streak" value={n.longest} unit={n.longest === 1 ? 'day' : 'days'} />
            <Stat label="Active days" value={n.active} />
            <Stat label="Busiest day" value={n.busiest} />
            <Stat label="Submissions, 12 months" value={n.total} />
          </dl>
          <Heat days={p.days} />
        </>
      ) : <p className="muted lc-note">This profile keeps its calendar private, so there are no dots to show. You can open it in LeetCode under Settings, Privacy.</p>}
      <div className="insights">
        {p.days && (
          <div>
            <span className="small-label">Last 30 days</span>
            <div className="insight-number">{n.month.toLocaleString()} {change !== null && <small className={change >= 0 ? 'up' : ''}>{change >= 0 ? '↑' : '↓'} {Math.abs(change)}% {change >= 0 ? 'more' : 'fewer'} than the 30 days before</small>}</div>
            <Line values={n.weeks} />
          </div>
        )}
        <div>
          <span className="small-label">Solved</span>
          <div className="insight-number">{p.solved.toLocaleString()}</div>
          <ul className="levels">
            {parts.map(([name, count]) => <li key={name}><span>{name}</span><i style={{ ['--part' as string]: p.solved ? count / p.solved : 0 }} /><b>{count}</b></li>)}
          </ul>
        </div>
        {p.recent.length > 0 && (
          <div>
            <span className="small-label">Solved last</span>
            <ul className="recent">
              {p.recent.filter((r, i) => p.recent.findIndex((x) => x.slug === r.slug) === i).slice(0, 4).map((r) => {
                const dry = QUESTIONS.find((q) => q.lc === r.slug || q.slug === r.slug);
                return (
                  <li key={`${r.slug}${r.at}`}>
                    <a href={`https://leetcode.com/problems/${encodeURIComponent(r.slug)}/`} target="_blank" rel="noopener noreferrer" className="truncate">{r.title}</a>
                    {dry && <Link to={`/dry-run/${dry.slug}`} aria-label={`Dry run ${r.title}`} title="See it run"><Play size={13} /></Link>}
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
      <div className="lc-foot"><span><span className="live-dot" /> Read at {new Date(p.readAt).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}, again every two minutes</span><Disconnect /></div>
    </>
  );
}

function Stat({ label, value, unit }: { label: string; value: number; unit?: string }) {
  return <div><dt>{label}</dt><dd>{value.toLocaleString()}{unit && <small> {unit}</small>}</dd></div>;
}

/** Submissions per week over a year, as one thin line. */
function Line({ values }: { values: number[] }) {
  const max = Math.max(1, ...values);
  const points = values.map((v, i) => `${((i / (values.length - 1)) * 300).toFixed(1)},${(56 - (v / max) * 50).toFixed(1)}`).join(' ');
  return (
    <svg className="spark" viewBox="0 0 300 60" preserveAspectRatio="none" role="img" aria-label={`Submissions per week in the last year, at most ${max}`}>
      <polyline points={points} fill="none" stroke="currentColor" strokeWidth="1.6" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  );
}

// ------------------------------------------------------------------------------------ the dots

const step = (n: number) => (n === 0 ? 0 : n < 2 ? 1 : n < 4 ? 2 : n < 8 ? 3 : 4);

function Heat({ days, waiting }: { days: Record<string, number>; waiting?: boolean }) {
  const scroll = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<{ x: number; y: number; text: ReactNode } | null>(null);
  const cells = useMemo(() => {
    const today = Math.floor(Date.now() / DAY) * DAY;
    const start = today - (new Date(today).getUTCDay() + 52 * 7) * DAY;
    return Array.from({ length: Math.round((today - start) / DAY) + 1 }, (_, i) => start + i * DAY);
  }, []);
  const months = cells.flatMap((time, i) => {
    const d = new Date(time);
    return d.getUTCDate() === 1 && i > 7 ? [{ week: Math.floor(i / 7), name: d.toLocaleDateString(undefined, { month: 'short', timeZone: 'UTC' }) }] : [];
  });
  useEffect(() => { if (scroll.current) scroll.current.scrollLeft = scroll.current.scrollWidth; }, []); // phones: the newest weeks first
  const point = (e: PointerEvent<HTMLDivElement>) => {
    const cell = (e.target as HTMLElement).closest<HTMLElement>('[data-day]');
    if (!cell) return setTip(null);
    const day = cell.dataset.day!, n = days[day] ?? 0;
    const box = e.currentTarget.getBoundingClientRect(), r = cell.getBoundingClientRect();
    setTip({
      x: Math.min(Math.max(r.left + r.width / 2 - box.left, 92), box.width - 92), y: r.top - box.top,
      text: <><b>{n ? plural(n, 'submission') : 'Nothing'}</b> on {new Date(`${day}T00:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}</>,
    });
  };
  const total = Object.values(days).reduce((a, b) => a + b, 0);
  return (
    <div className={`heat ${waiting ? 'waiting' : ''}`} onPointerMove={point} onPointerLeave={() => setTip(null)}>
      <div ref={scroll} className="heat-scroll">
        <div className="heat-months" aria-hidden="true">{months.map((m) => <span key={m.week} style={{ gridColumn: m.week + 1 }}>{m.name}</span>)}</div>
        <div className="heat-grid" role="img" aria-label={waiting ? 'Loading' : `${plural(total, 'submission')}, one dot for every day of the last year`}>
          {cells.map((time) => {
            const day = iso(time), n = days[day] ?? 0;
            return <i key={day} data-day={day} data-step={step(n)}>{n > 0 && n < 100 ? n : ''}</i>;
          })}
        </div>
      </div>
      <div className="heat-legend">{waiting ? 'Fetching the latest data' : <><span>Less</span>{[0, 1, 2, 3, 4].map((s) => <i key={s} data-step={s} />)}<span>More</span></>}</div>
      {tip && <div className="heat-tip" style={{ left: tip.x, top: tip.y }}>{tip.text}</div>}
    </div>
  );
}
