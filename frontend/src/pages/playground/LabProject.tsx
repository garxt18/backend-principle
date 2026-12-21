import { useQuery, useQueryClient } from '@tanstack/react-query';
import { clsx } from 'clsx';
import { ArrowLeft, CheckCircle2, ChevronDown, Database, Download, Keyboard, Laptop, LayoutGrid, MonitorSmartphone, Network, Play, Search, Server, Share2, Sparkles, Upload } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Button, ErrorState, PageSkeleton, Progress } from '../../components/ui';
import { api, downloadFile } from '../../lib/api';
import { pct } from '../../lib/format';
import { keys } from '../../lib/queries';
import { useToast } from '../../lib/toast';
import type { Insights, LabFileEntry, LabProjectDetail, SyncResult, Track } from '../../lib/types';
import { ProjectSearch } from './ProjectSearch';
import { ShareDialog } from './ShareDialog';
import { Architecture } from './understand/Architecture';
import { AiSection, BackendSection, DatabaseSection, FrontendSection, OverviewSection } from './understand/Sections';

type Tab = 'overview' | 'map' | 'search' | 'backend' | 'database' | 'ai' | 'frontend' | 'retype';

const TABS: { id: Tab; label: string; icon: ReactNode }[] = [
  { id: 'overview', label: 'Overview', icon: <LayoutGrid size={15} /> },
  { id: 'map', label: 'Architecture', icon: <Network size={15} /> },
  { id: 'search', label: 'Search', icon: <Search size={15} /> },
  { id: 'backend', label: 'Backend', icon: <Server size={15} /> },
  { id: 'database', label: 'Database', icon: <Database size={15} /> },
  { id: 'ai', label: 'AI', icon: <Sparkles size={15} /> },
  { id: 'frontend', label: 'Frontend', icon: <MonitorSmartphone size={15} /> },
  { id: 'retype', label: 'Retype', icon: <Keyboard size={15} /> },
];

/**
 * One project, explained. The architecture tab tells how it works as a story; the tabs after it show the details,
 * backend first and frontend last, and "Retype" is the line-by-line rebuild mode.
 */
export default function LabProject() {
  const { projectId = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const tab = (TABS.find((t) => t.id === params.get('tab'))?.id ?? 'overview') as Tab;
  const [sharing, setSharing] = useState(false);
  const detail = useQuery({ queryKey: keys.labProject(projectId), queryFn: () => api<LabProjectDetail>(`/api/lab/projects/${projectId}`) });
  const insights = useQuery({ queryKey: keys.labInsights(projectId), queryFn: () => api<Insights>(`/api/lab/projects/${projectId}/insights`), staleTime: Infinity });
  const fileIds = useMemo(() => new Map((detail.data?.files ?? []).map((f) => [f.path, f.id])), [detail.data]);

  if (detail.isPending) return <div className="container"><PageSkeleton /></div>;
  if (detail.error && !detail.data) return <div className="container page"><ErrorState error={detail.error} /></div>;
  const d = detail.data!;
  const counts: Partial<Record<Tab, number>> = insights.data ? {
    backend: insights.data.endpoints.length,
    database: insights.data.database.tables.length,
    ai: insights.data.ai.length,
    frontend: insights.data.files.filter((f) => f.section === 'FRONTEND').length,
  } : {};

  return (
    <div className="container page">
      <Link to="/#projects" className="small muted row" style={{ marginBottom: 12 }}><ArrowLeft size={14} /> All projects</Link>
      <div className="page-header">
        <div>
          <div className="eyebrow">{d.project.stackLabel}</div>
          <h1>{d.project.name}</h1>
          <p>
            {d.project.description || `${d.project.fileCount} files · ${d.project.totalLines.toLocaleString()} lines`}
            {d.project.sharedBy && <> · shared by {d.project.sharedBy}, read only</>}
            {d.project.sourceUrl && <> · <a className="link" href={d.project.sourceUrl} target="_blank" rel="noopener noreferrer">GitHub</a></>}
          </p>
        </div>
        {d.project.owned && <Button onClick={() => setSharing(true)}><Share2 size={15} /> Share</Button>}
        {sharing && <ShareDialog projectId={projectId} name={d.project.name} onClose={() => setSharing(false)} />}
      </div>

      <nav className="u-tabs" aria-label="Project sections">
        {TABS.map((t) => (
          <button key={t.id} className={clsx('u-tab', tab === t.id && 'on')} onClick={() => setParams(t.id === 'overview' ? {} : { tab: t.id }, { replace: true })} aria-current={tab === t.id}>
            {t.icon}{t.label}{counts[t.id] ? <span className="u-count">{counts[t.id]}</span> : null}
          </button>
        ))}
      </nav>

      <div className="u-body" key={tab}>
        {tab === 'retype' ? <Retype d={d} projectId={projectId} /> : tab === 'search' ? <ProjectSearch projectId={projectId} /> : insights.isPending ? <PageSkeleton /> : insights.error && !insights.data ? <ErrorState error={insights.error} /> : (
          <>
            {tab === 'overview' && <OverviewSection data={insights.data!} fileIds={fileIds} />}
            {tab === 'backend' && <BackendSection data={insights.data!} fileIds={fileIds} />}
            {tab === 'database' && <DatabaseSection data={insights.data!} fileIds={fileIds} />}
            {tab === 'ai' && <AiSection data={insights.data!} fileIds={fileIds} />}
            {tab === 'frontend' && <FrontendSection data={insights.data!} fileIds={fileIds} />}
            {tab === 'map' && <Architecture name={d.project.name} data={insights.data!} fileIds={fileIds} />}
          </>
        )}
      </div>
    </div>
  );
}

/** The original Rebuild Lab: retype the project line by line, in build order. */
function Retype({ d, projectId }: { d: LabProjectDetail; projectId: string }) {
  const [params] = useSearchParams();
  const [frontendOpen, setFrontendOpen] = useState(params.get('track') === 'FRONTEND');
  // Coming back from a file: scroll to its layer (the #layer-... part of the address) instead of the top.
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    const target = id ? document.getElementById(id) : document.getElementById(params.get('track') === 'FRONTEND' ? 'track-FRONTEND' : '');
    if (target) requestAnimationFrame(() => target.scrollIntoView({ block: 'start', behavior: 'smooth' }));
  }, [params, frontendOpen]);
  const backend = d.files.filter((f) => f.track === 'BACKEND');
  const frontend = d.files.filter((f) => f.track === 'FRONTEND');
  const next = backend.find((f) => !f.completed) ?? frontend.find((f) => !f.completed) ?? d.files[0];
  return (
    <>
      <div className="row-between" style={{ marginBottom: 14 }}>
        <p className="small muted">Retype the project line by line, in the order a senior engineer would build it.</p>
        {next && <Link to={`/playground/f/${next.id}`} className="btn btn-primary"><Play size={15} /> {d.linesCompleted ? 'Continue rebuilding' : 'Start rebuilding'}</Link>}
      </div>
      <div className="grid grid-2" style={{ marginBottom: 16 }}>
        <TrackCard icon={<Server size={15} />} title="Backend & database" files={backend} note="Main track: build files, config, SQL, entities, repositories, services, controllers, tests." />
        <TrackCard icon={<MonitorSmartphone size={15} />} title="Frontend (optional)" files={frontend} note={frontend.length ? 'Pages, components and styles - practise them after the backend if you like.' : 'This project has no frontend files.'} />
      </div>
      <SyncCard projectId={projectId} projectName={d.project.name} />
      <h2 className="section-heading"><Server size={17} /> Backend & database</h2>
      <LayerList d={d} track="BACKEND" />
      {frontend.length > 0 && (
        <section className="frontend-section" id="track-FRONTEND">
          <button type="button" className="frontend-toggle" onClick={() => setFrontendOpen((o) => !o)} aria-expanded={frontendOpen}>
            <MonitorSmartphone size={17} />
            <span className="grow" style={{ textAlign: 'left' }}>
              <span style={{ fontWeight: 650, display: 'block' }}>Frontend practice (optional)</span>
              <span className="tiny subtle">{frontend.length} files · {frontend.reduce((s, f) => s + f.lineCount, 0).toLocaleString()} lines</span>
            </span>
            <ChevronDown size={18} className={clsx('acc-chevron', frontendOpen && 'rot')} />
          </button>
          {frontendOpen && <div style={{ marginTop: 12 }}><LayerList d={d} track="FRONTEND" /></div>}
        </section>
      )}
    </>
  );
}

function TrackCard({ icon, title, files, note }: { icon: ReactNode; title: string; files: LabFileEntry[]; note: string }) {
  const lines = files.reduce((s, f) => s + f.lineCount, 0);
  const done = files.reduce((s, f) => s + f.linesCompleted, 0);
  const filesDone = files.filter((f) => f.completed).length;
  return (
    <div className="card stat-card">
      <span className="stat-label">{icon} {title}</span>
      <span className="stat-value">{filesDone}<span className="subtle" style={{ fontSize: 14, fontWeight: 500 }}> / {files.length} files</span></span>
      <Progress label={`${title}: lines retyped`} value={pct(done, lines || 1)} tone={files.length && filesDone === files.length ? 'success' : undefined} />
      <span className="stat-sub">{done.toLocaleString()} / {lines.toLocaleString()} lines · {note}</span>
    </div>
  );
}

function LayerList({ d, track }: { d: LabProjectDetail; track: Track }) {
  const files = d.files.filter((f) => f.track === track);
  const byLayer = new Map<string, LabFileEntry[]>();
  files.forEach((f) => byLayer.set(f.layer, [...(byLayer.get(f.layer) ?? []), f]));
  const layers = d.layers.filter((l) => byLayer.has(l.layer));
  return (
    <div className="stack stagger">
      {layers.map((layer, i) => (
        <div key={layer.layer} className="card layer-card" id={`layer-${track}-${layer.layer}`}>
          <div className="row" style={{ gap: 12, flexWrap: 'nowrap', alignItems: 'flex-start' }}>
            <span className="step-num">{i + 1}</span>
            <div style={{ minWidth: 0 }}>
              <h3>{layer.label}</h3>
              <p className="small muted" style={{ marginTop: 2 }}>{layer.why}</p>
            </div>
          </div>
          <div style={{ marginTop: 10 }}>
            {byLayer.get(layer.layer)!.map((f) => (
              <Link key={f.id} to={`/playground/f/${f.id}`} className="file-row">
                {f.completed ? <CheckCircle2 size={16} color="var(--success)" /> : <span className="timeline-dot" style={{ width: 9, height: 9 }} />}
                <span className="path">{f.path}</span>
                <Progress label={`${f.path}: lines retyped`} value={pct(f.linesCompleted, f.lineCount || 1)} tone={f.completed ? 'success' : undefined} className="progress-thin" />
                <span className="tiny subtle" style={{ textAlign: 'right' }}>{f.linesCompleted}/{f.lineCount}</span>
              </Link>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function SyncCard({ projectId, projectName }: { projectId: string; projectName: string }) {
  const qc = useQueryClient();
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [downloading, setDownloading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState<SyncResult | null>(null);

  const download = async () => {
    setDownloading(true);
    try {
      await downloadFile(`/api/lab/projects/${projectId}/progress/export`, `${projectName}-rebuild-progress.zip`);
      toast('Downloaded - unzip it and open the folder in your IDE');
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setDownloading(false);
    }
  };

  const upload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    try {
      const form = new FormData();
      form.append('file', file);
      const r = await api<SyncResult>(`/api/lab/projects/${projectId}/progress/import`, { method: 'POST', form });
      setResult(r);
      qc.invalidateQueries({ queryKey: keys.labProject(projectId) });
      toast(r.linesAfter > r.linesBefore ? `Synced: +${r.linesAfter - r.linesBefore} lines` : 'Synced - nothing new to add');
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="card sync-card" style={{ marginBottom: 22 }}>
      <div className="row" style={{ gap: 12, alignItems: 'flex-start', flexWrap: 'nowrap' }}>
        <Laptop size={22} style={{ flex: 'none', color: 'var(--accent)', marginTop: 2 }} />
        <div className="grow">
          <span className="card-title">Continue on your computer</span>
          <p className="small muted" style={{ marginTop: 4 }}>
            Download a zip with every file you started (cut at the line you reached) plus the originals in <code>_reference/</code>. Keep typing in IntelliJ / VS Code, then zip the folder and sync it back - matching lines become your progress here.
          </p>
          <div className="row" style={{ marginTop: 12 }}>
            <Button variant="outline" size="sm" loading={downloading} onClick={download}><Download size={14} /> Download progress</Button>
            <Button variant="outline" size="sm" loading={uploading} onClick={() => input.current?.click()}><Upload size={14} /> Sync from computer</Button>
            <input ref={input} type="file" accept=".zip,application/zip" hidden onChange={upload} />
          </div>
        </div>
      </div>
      {result && (
        <div className="sync-result">
          <div className="small" style={{ fontWeight: 600 }}>
            {result.filesMatched} file{result.filesMatched === 1 ? '' : 's'} matched · {result.filesAdvanced} advanced · {result.linesBefore} → {result.linesAfter} lines
          </div>
          {result.files.filter((f) => f.after > f.before || f.mismatchLine).map((f) => (
            <div key={f.path} className="sync-row">
              <span className="path mono">{f.path}</span>
              <span className="tiny">{f.before} → <strong>{f.after}</strong> / {f.lineCount}</span>
              {f.mismatchLine && (
                <span className="tiny sync-mismatch">
                  Your line {f.mismatchLine} differs. Expected <code>{f.expected}</code>, found <code>{f.found}</code>
                </span>
              )}
            </div>
          ))}
          {result.unmatched.length > 0 && <p className="tiny subtle">Not part of this project (ignored): {result.unmatched.slice(0, 5).join(', ')}{result.unmatched.length > 5 ? ` +${result.unmatched.length - 5} more` : ''}</p>}
        </div>
      )}
    </div>
  );
}
