import { clsx } from 'clsx';
import { Boxes, ChevronDown, Cloud, Cpu, Database, Layers, MonitorSmartphone, Pause, Play, Search, Server, SkipBack, SkipForward, User } from 'lucide-react';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { Insights, RequestFlow } from '../../../lib/types';
import { ArchitectureMap } from './ArchitectureMap';

/**
 * Architecture in two views a person can actually read:
 * 1. The big picture: user -> frontend -> backend -> database -> outside services, with what travels on each arrow.
 * 2. Follow a request: pick a feature and an endpoint and watch it go page -> handler -> service -> repository ->
 *    table and back, step by step, as a sequence diagram with plain-language notes.
 * The old every-file import map is still there, folded away, for when you want that level of detail.
 */
export function Architecture({ data, fileIds }: { data: Insights; fileIds: Map<string, string> }) {
  return (
    <div className="stack-lg">
      <BigPicture data={data} fileIds={fileIds} />
      <FlowExplorer flows={data.flows} fileIds={fileIds} />
      <details className="arch-advanced">
        <summary><Boxes size={15} /> Every file and how they import each other (advanced) <ChevronDown size={15} className="acc-chevron" /></summary>
        <div style={{ marginTop: 14 }}>
          <ArchitectureMap arch={data.architecture} endpoints={data.endpoints} fileIds={fileIds} />
        </div>
      </details>
    </div>
  );
}

// ------------------------------------------------------------------------------------------------ big picture

interface Box { key: string; icon: ReactNode; title: string; sub: string; items: { label: string; path?: string }[] }

function BigPicture({ data, fileIds }: { data: Insights; fileIds: Map<string, string> }) {
  const frontendFiles = data.files.filter((f) => f.section === 'FRONTEND');
  const pages = frontendFiles.filter((f) => /page|pages\/|routes\/|views\/|\.html$/i.test(f.path));
  const endpoints = data.endpoints.filter((e) => e.method !== 'ACTION');
  const actions = data.endpoints.filter((e) => e.method === 'ACTION');
  const handlers = [...new Set(data.endpoints.map((e) => e.file))];
  const direct = data.apiCalls.filter((c) => c.method === 'TABLE' || c.method === 'RPC');
  const http = data.apiCalls.filter((c) => c.method !== 'TABLE' && c.method !== 'RPC');
  const outside = [
    ...data.services.filter((s) => !['Hosting', 'Database', 'Container', 'Local development'].includes(s.kind)).map((s) => s.name),
    ...[...new Set(data.ai.map((a) => a.provider))],
  ];
  const hosting = data.services.filter((s) => s.kind === 'Hosting').map((s) => s.name);
  const hasBackend = handlers.length > 0;
  const hasFrontend = frontendFiles.length > 0;

  const backendTitle = data.stack === 'SPRING' ? 'Spring Boot API' : data.stack === 'NEXTJS' ? 'Next.js server' : data.stack === 'NODE' ? 'Node.js API'
    : endpoints.some((e) => e.path.startsWith('/functions/v1/')) ? 'Edge functions' : 'Backend';
  const boxes: Box[] = [
    { key: 'user', icon: <User size={18} />, title: 'User', sub: 'A browser or phone', items: [{ label: 'opens the site, clicks, submits forms' }] },
    ...(hasFrontend ? [{
      key: 'frontend', icon: <MonitorSmartphone size={18} />, title: 'Frontend', sub: `${pages.length || frontendFiles.length} pages · ${frontendFiles.length} files`,
      items: (pages.length ? pages : frontendFiles).slice(0, 4).map((f) => ({ label: f.path.split('/').pop()!, path: f.path })),
    }] : []),
    ...(hasBackend ? [{
      key: 'backend', icon: <Server size={18} />, title: backendTitle,
      sub: [endpoints.length && `${endpoints.length} endpoints`, actions.length && `${actions.length} server actions`].filter(Boolean).join(' · ') || `${handlers.length} handlers`,
      items: handlers.slice(0, 4).map((p) => ({ label: p.split('/').pop()!, path: p })),
    }] : []),
    ...(data.database.engine || data.database.tables.length ? [{
      key: 'db', icon: <Database size={18} />, title: data.database.engine ?? 'Database', sub: `${data.database.tables.length} tables${data.database.access ? ` · ${data.database.access}` : ''}`,
      items: data.database.tables.slice(0, 4).map((t) => ({ label: t.name })),
    }] : []),
  ];

  const arrow = (from: string, to: string): string => {
    if (from === 'user') return 'opens pages';
    if (from === 'frontend' && to === 'backend') return http.length ? `HTTP requests · JSON (${http.length} calls)` : actions.length ? 'server actions' : 'requests';
    if (from === 'frontend' && to === 'db') return 'supabase-js, guarded by RLS';
    if (from === 'backend' && to === 'db') return `SQL via ${data.database.access || 'queries'}`;
    return 'requests';
  };
  const steps: string[] = [];
  if (hasFrontend) steps.push('The user opens a page in the browser.');
  if (hasFrontend && hasBackend) steps.push(http.length ? 'The page sends an HTTP request (JSON) to an endpoint on the server.' : 'The page calls a server action, which runs on the server.');
  if (hasBackend) steps.push('The handler checks the request and hands the work to the business logic.');
  if (hasBackend && data.database.tables.length) steps.push(`The logic reads or writes the database through ${data.database.access || 'queries'}.`);
  if (direct.length) steps.push('Some pages skip the server and query the database directly with supabase-js; row level security decides what each user may see.');
  if (outside.length) steps.push(`The server also talks to ${outside.slice(0, 4).join(', ')}.`);
  steps.push('The answer travels back the same way, and the page shows it.');

  return (
    <section>
      <div className="arch-head">
        <div>
          <span className="eyebrow">01 · The big picture</span>
          <h2 className="arch-title">How this app works, in one line</h2>
        </div>
        {hosting.length > 0 && <span className="tiny subtle">Hosted on {hosting.join(', ')}</span>}
      </div>
      <div className="bp" style={{ ['--n' as string]: boxes.length }}>
        {boxes.map((b, i) => (
          <div key={b.key} className="bp-cell">
            <div className={clsx('bp-box', `bp-${b.key}`)}>
              <div className="bp-icon">{b.icon}</div>
              <strong>{b.title}</strong>
              <span className="tiny subtle">{b.sub}</span>
              <ul>
                {b.items.map((it) => (
                  <li key={it.label} className="mono tiny">
                    {it.path && fileIds.get(it.path) ? <Link to={`/playground/s/${fileIds.get(it.path)}`}>{it.label}</Link> : it.label}
                  </li>
                ))}
              </ul>
            </div>
            {i < boxes.length - 1 && (
              <div className="bp-arrow" style={{ ['--d' as string]: `${i * 0.9}s` }}>
                <span className="bp-arrow-label">{arrow(b.key, boxes[i + 1]!.key)}</span>
                <span className="bp-line"><span className="bp-packet" /></span>
              </div>
            )}
          </div>
        ))}
      </div>
      {(outside.length > 0 || (direct.length > 0 && hasBackend)) && (
        <div className="bp-extra">
          {outside.length > 0 && <span className="bp-chip"><Cloud size={14} /> Outside services: {outside.join(', ')}</span>}
          {direct.length > 0 && hasBackend && <span className="bp-chip"><Database size={14} /> {new Set(direct.map((d) => d.file)).size} pages also query the database directly</span>}
        </div>
      )}
      <ol className="bp-steps">{steps.map((s, i) => <li key={i}><span className="step-num">{i + 1}</span>{s}</li>)}</ol>
    </section>
  );
}

// ------------------------------------------------------------------------------------------------ flows

const KIND: Record<RequestFlow['participants'][number]['kind'], { icon: ReactNode; label: string }> = {
  page: { icon: <MonitorSmartphone size={15} />, label: 'Page' },
  api: { icon: <Server size={15} />, label: 'Endpoint' },
  logic: { icon: <Cpu size={15} />, label: 'Logic' },
  data: { icon: <Layers size={15} />, label: 'Data access' },
  db: { icon: <Database size={15} />, label: 'Database' },
};

function FlowExplorer({ flows, fileIds }: { flows: RequestFlow[]; fileIds: Map<string, string> }) {
  const [q, setQ] = useState('');
  const best = useMemo(() => flows.find((f) => f.participants.some((p) => p.kind === 'db') && f.participants.length >= 4) ?? flows[0], [flows]);
  const [selected, setSelected] = useState<string | undefined>(best?.id);
  const flow = flows.find((f) => f.id === selected) ?? best;
  const features = useMemo(() => {
    const term = q.trim().toLowerCase();
    const map = new Map<string, RequestFlow[]>();
    flows.filter((f) => !term || `${f.feature} ${f.method} ${f.path}`.toLowerCase().includes(term))
      .forEach((f) => map.set(f.feature, [...(map.get(f.feature) ?? []), f]));
    return [...map.entries()];
  }, [flows, q]);
  const [open, setOpen] = useState<Set<string>>(() => new Set(best ? [best.feature] : []));

  if (!flows.length) {
    return (
      <section>
        <span className="eyebrow">02 · Follow a request</span>
        <p className="small subtle">No endpoints, server actions or database calls were found, so there is no request to follow.</p>
      </section>
    );
  }

  return (
    <section>
      <div className="arch-head">
        <div>
          <span className="eyebrow">02 · Follow a request</span>
          <h2 className="arch-title">Pick a feature and watch one request travel</h2>
        </div>
      </div>
      <div className="flow-layout">
        <aside className="flow-list">
          <label className="picker-search flow-search"><Search size={14} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find an endpoint…" /></label>
          <div className="flow-features">
            {features.map(([feature, list]) => {
              const isOpen = open.has(feature) || q.trim() !== '';
              return (
                <div key={feature} className="flow-feature">
                  <button className="flow-feature-head" aria-expanded={isOpen}
                    onClick={() => setOpen((s) => { const n = new Set(s); if (n.has(feature)) n.delete(feature); else n.add(feature); return n; })}>
                    <ChevronDown size={14} className={clsx('acc-chevron', isOpen && 'rot')} />
                    <span>{feature}</span>
                    <span className="tiny subtle">{list.length}</span>
                  </button>
                  {isOpen && list.map((f) => (
                    <button key={f.id} className={clsx('flow-item', flow?.id === f.id && 'on')} onClick={() => setSelected(f.id)}>
                      <span className={`method m-${f.method.toLowerCase()}`}>{f.method === 'ACTION' ? 'ACT' : f.method}</span>
                      <span className="mono">{f.path}</span>
                    </button>
                  ))}
                </div>
              );
            })}
          </div>
        </aside>
        {flow && <Sequence key={flow.id} flow={flow} fileIds={fileIds} />}
      </div>
    </section>
  );
}

/** A sequence diagram: one column per participant, one row per arrow, played step by step. */
function Sequence({ flow, fileIds }: { flow: RequestFlow; fileIds: Map<string, string> }) {
  const n = flow.participants.length;
  const total = flow.steps.length;
  const [shown, setShown] = useState(total);
  const [playing, setPlaying] = useState(false);
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    if (!playing) return;
    if (shown >= total) { setPlaying(false); return; }
    const t = window.setTimeout(() => setShown((s) => s + 1), 900);
    return () => window.clearTimeout(t);
  }, [playing, shown, total]);

  const play = () => { if (shown >= total) setShown(0); setPlaying(true); };
  const current = playing || shown < total ? shown - 1 : hover;
  const reads = flow.steps.filter((s) => !s.reply && flow.participants[s.to]?.kind === 'db');
  const deepest = Math.max(...flow.steps.map((s) => s.to));

  return (
    <div className="seq-card">
      <div className="seq-top">
        <div>
          <span className={`method m-${flow.method.toLowerCase()}`}>{flow.method === 'ACTION' ? 'ACTION' : flow.method}</span>{' '}
          <strong className="mono">{flow.path}</strong>
          <p className="tiny subtle" style={{ marginTop: 4 }}>
            Passes through {n} parts{reads.length ? ` and touches ${[...new Set(reads.map((r) => r.label.split(' ').pop()))].join(', ')}` : ''}. Read it top to bottom: orange arrows go in, green arrows bring the answer back.
          </p>
        </div>
        <div className="row">
          <button className="btn btn-sm btn-ghost" onClick={() => { setPlaying(false); setShown((s) => Math.max(0, (s >= total ? 0 : s) - 1)); }} title="Step back"><SkipBack size={14} /></button>
          <button className="btn btn-sm btn-primary" onClick={() => (playing ? setPlaying(false) : play())}>{playing ? <><Pause size={14} /> Pause</> : <><Play size={14} /> Play the request</>}</button>
          <button className="btn btn-sm btn-ghost" onClick={() => { setPlaying(false); setShown((s) => (s >= total ? 1 : s + 1)); }} title="Next step"><SkipForward size={14} /></button>
        </div>
      </div>

      <div className="seq-scroll">
        <div className="seq" style={{ gridTemplateColumns: `36px repeat(${n}, minmax(128px, 1fr))`, gridTemplateRows: `auto repeat(${total}, 44px)` }}>
          <div className="seq-corner" />
          {flow.participants.map((p, i) => {
            const id = p.path ? fileIds.get(p.path) : undefined;
            const body = (
              <>
                <span className="seq-kind">{KIND[p.kind].icon} {KIND[p.kind].label}</span>
                <span className="seq-name mono">{p.label}</span>
              </>
            );
            return (
              <div key={i} className={clsx('seq-head', `k-${p.kind}`, i > deepest && 'dim')} style={{ gridColumn: i + 2 }}>
                {id ? <Link to={`/playground/s/${id}`} title={`Study ${p.path}`}>{body}</Link> : <div>{body}</div>}
              </div>
            );
          })}
          {flow.participants.map((p, i) => <div key={`l${i}`} className={clsx('seq-life', `k-${p.kind}`)} style={{ gridColumn: i + 2, gridRow: `2 / span ${total}` }} />)}
          {flow.steps.map((s, i) => {
            const lo = Math.min(s.from, s.to);
            const hi = Math.max(s.from, s.to);
            const span = hi - lo + 1;
            const edge = `${50 / span}%`;
            const visible = i < shown;
            return [
              <div key={`n${i}`} className={clsx('seq-num', current === i && 'on', !visible && 'hidden')} style={{ gridRow: i + 2, gridColumn: 1 }}>{i + 1}</div>,
              <div key={`a${i}`} className={clsx('seq-row', !visible && 'hidden', current === i && 'on')} style={{ gridRow: i + 2, gridColumn: `${lo + 2} / span ${span}` }}
                onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
                <div className={clsx('seq-arrow', s.reply ? 'reply' : 'call', s.to < s.from ? 'left' : 'right')} style={{ left: edge, right: edge }}>
                  <span className="seq-label mono">{s.label}</span>
                </div>
              </div>,
            ];
          })}
        </div>
      </div>

      <ol className="seq-notes">
        {flow.steps.map((s, i) => (
          <li key={i} className={clsx(s.reply && 'reply', current === i && 'on', i >= shown && 'hidden')} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
            <span className="seq-note-num">{i + 1}</span>{s.note}
          </li>
        ))}
      </ol>
    </div>
  );
}
