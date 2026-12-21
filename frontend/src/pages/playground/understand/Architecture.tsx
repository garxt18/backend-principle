import { clsx } from 'clsx';
import { ChevronDown, Cpu, Database, ImageDown, Layers, MonitorSmartphone, Pause, Play, Search, Server, SkipBack, SkipForward } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Button, Chips } from '../../../components/ui';
import { architectureSvg, savePng, saveSvg } from '../../../lib/exportImage';
import { useToast } from '../../../lib/toast';
import type { Insights, RequestFlow } from '../../../lib/types';
import { ArchitectureMap } from './ArchitectureMap';
import { Story } from './Story';
import { FixIt, Technologies } from './Toolbox';

type View = 'story' | 'request' | 'tools' | 'fix' | 'map';

const VIEWS: { value: View; label: string }[] = [
  { value: 'story', label: 'How it works' },
  { value: 'request', label: 'Follow a request' },
  { value: 'tools', label: 'Technologies' },
  { value: 'fix', label: 'Fix an error' },
  { value: 'map', label: 'All connections' },
];

/**
 * Architecture, from the idea to the details: the layers as a story, one request on its way through them, the
 * technologies, what to do when something breaks, and last the map of every file.
 */
export function Architecture({ name, data, fileIds }: { name: string; data: Insights; fileIds: Map<string, string> }) {
  const [params, setParams] = useSearchParams();
  const view = VIEWS.find((v) => v.value === params.get('view'))?.value ?? 'story';
  const go = useCallback((next: { view?: View; stage?: string }) => setParams((old) => {
    const p = new URLSearchParams(old);
    if (next.view) p.set('view', next.view);
    if (next.stage) p.set('stage', next.stage);
    return p;
  }, { replace: true, preventScrollReset: true }), [setParams]);
  const openStage = useCallback((stage: string) => go({ view: 'story', stage }), [go]);

  return (
    <div className="stack-lg">
      <div className="row-between">
        <Chips label="What do you want to see?" value={view} onChange={(v) => go({ view: v })} options={VIEWS} />
        <ExportMenu name={name} data={data} />
      </div>
      <div key={view} className="view-in">
        {view === 'story' && <Story story={data.story} fileIds={fileIds} stage={params.get('stage')} onStage={openStage} />}
        {view === 'request' && <FlowExplorer flows={data.flows} fileIds={fileIds} />}
        {view === 'tools' && <Technologies story={data.story} onStage={openStage} />}
        {view === 'fix' && <FixIt story={data.story} fileIds={fileIds} onStage={openStage} />}
        {view === 'map' && <ArchitectureMap arch={data.architecture} endpoints={data.endpoints} fileIds={fileIds} />}
      </div>
    </div>
  );
}

function ExportMenu({ name, data }: { name: string; data: Insights }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  if (!data.story.stages.length) return null;
  const png = async () => {
    setBusy(true);
    try {
      await savePng(name, architectureSvg(name, data));
      toast('Picture saved');
    } catch (e) {
      toast((e as Error).message || 'The picture could not be created. Try the SVG instead.', 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="row">
      <Button size="sm" loading={busy} onClick={png}><ImageDown size={15} /> Save as picture</Button>
      <Button size="sm" variant="ghost" title="Stays sharp at any size and opens in Figma or a browser" onClick={() => { saveSvg(name, architectureSvg(name, data)); toast('SVG saved'); }}>SVG</Button>
    </div>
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
    flows.filter((f) => !term || `${f.title} ${f.feature} ${f.method} ${f.path}`.toLowerCase().includes(term))
      .forEach((f) => map.set(f.feature, [...(map.get(f.feature) ?? []), f]));
    return [...map.entries()];
  }, [flows, q]);
  const [open, setOpen] = useState<Set<string>>(() => new Set(best ? [best.feature] : []));

  if (!flows.length) {
    return (
      <section className="card">
        <p className="muted">No endpoints, server actions or database calls were found, so there is no request to follow.</p>
      </section>
    );
  }

  return (
    <section>
      <div className="arch-head">
        <div>
          <h2 className="arch-title">Pick something a person does and watch it travel</h2>
        </div>
      </div>
      <div className="flow-layout">
        <aside className="flow-list">
          <label className="picker-search flow-search"><Search size={14} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a request…" aria-label="Find a request" /></label>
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
                      <span className="flow-name"><strong>{f.title}</strong><small className="mono">{f.path}</small></span>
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
          <strong className="seq-title">{flow.title}</strong> <span className="mono small muted">{flow.path}</span>
          <p className="tiny subtle" style={{ marginTop: 4 }}>
            Passes through {n} parts{reads.length ? ` and touches ${[...new Set(reads.map((r) => r.label.split(' ').pop()))].join(', ')}` : ''}. Read it from top to bottom: purple arrows go in, green arrows bring the answer back.
          </p>
        </div>
        <div className="row">
          <button className="btn btn-sm btn-ghost" onClick={() => { setPlaying(false); setShown((s) => Math.max(0, (s >= total ? 0 : s) - 1)); }} title="Step back" aria-label="Step back"><SkipBack size={14} /></button>
          <button className="btn btn-sm btn-primary" onClick={() => (playing ? setPlaying(false) : play())}>{playing ? <><Pause size={14} /> Pause</> : <><Play size={14} /> Play the request</>}</button>
          <button className="btn btn-sm btn-ghost" onClick={() => { setPlaying(false); setShown((s) => (s >= total ? 1 : s + 1)); }} title="Next step" aria-label="Next step"><SkipForward size={14} /></button>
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
