import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowUpRight, Folder, GitCompare, LayoutGrid, List, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { siHtml5, siNextdotjs, siNodedotjs, siOpenjdk, siReact, siSpringboot, type SimpleIcon } from 'simple-icons';
import { Heading } from '../../components/site/bits';
import { Brand } from '../../components/site/Brand';
import { hash } from '../../components/site/dither';
import { Window } from '../../components/site/Window';
import { Button, ConfirmDialog, ErrorState, Field, Skeleton } from '../../components/ui';
import { api } from '../../lib/api';
import { formatDate } from '../../lib/format';
import { keys, useProjects } from '../../lib/queries';
import { useToast } from '../../lib/toast';
import type { LabProject } from '../../lib/types';
import { ui } from '../../lib/ui';

type View = 'grid' | 'list';
const FIRST = 8; // two full rows on a wide screen

function savedView(): View {
  try {
    return localStorage.getItem('bp-projects') === 'list' ? 'list' : 'grid';
  } catch {
    return 'grid';
  }
}

export function Projects() {
  const projects = useProjects();
  const [view, setView] = useState<View>(savedView);
  const [all, setAll] = useState(false);
  const [comparing, setComparing] = useState(false);
  const mine = projects.data?.filter((p) => !p.template) ?? [];
  const samples = projects.data?.filter((p) => p.template) ?? [];
  const shown = all ? mine : mine.slice(0, FIRST);
  const choose = (v: View) => {
    setView(v);
    try { localStorage.setItem('bp-projects', v); } catch { /* only for this visit then */ }
  };

  return (
    <section id="projects" className="section reveal">
      <Heading icon={<Folder size={26} />} title="Your projects" side={mine.length > 0 && (
        <div className="row">
          {mine.length > 1 && <Button variant="ghost" onClick={() => setComparing(true)}><GitCompare size={16} /> Compare versions</Button>}
          <div className="switch" role="group" aria-label="Show projects as">
            <button type="button" aria-label="Cards" aria-pressed={view === 'grid'} onClick={() => choose('grid')}><LayoutGrid size={16} /></button>
            <button type="button" aria-label="List" aria-pressed={view === 'list'} onClick={() => choose('list')}><List size={17} /></button>
          </div>
          <Button variant="primary" onClick={() => ui.openImport()}><Plus size={16} /> Import a project</Button>
        </div>
      )} />
      {projects.error && !projects.data ? <ErrorState error={projects.error} /> : projects.isPending ? (
        <div className="projects grid">{[0, 1, 2].map((i) => <Skeleton key={i} height={320} style={{ borderRadius: 18 }} />)}</div>
      ) : mine.length ? (
        <div className={`projects ${view}`}>
          {shown.map((p) => <Card key={p.id} p={p} />)}
          {/* One or two projects leave most of the row open: the import fills it. */}
          {view === 'grid' && mine.length < 3 && <button type="button" className="project-new rest" style={{ gridColumn: `${mine.length + 1} / -1` }} onClick={() => ui.openImport()}><Plus size={30} /><b>Import another project</b><span>Paste a GitHub link, or drop a zip anywhere on this page</span></button>}
        </div>
      ) : (
        <button type="button" className="project-new" onClick={() => ui.openImport()}><Plus size={30} /><b>Import your first project</b><span>Paste a GitHub link, or drop a zip anywhere on this page</span></button>
      )}
      {mine.length > FIRST && <div className="more"><Button variant="glossy" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${mine.length}`}</Button></div>}
      {samples.length > 0 && (
        <div className="samples">
          <h3>{mine.length ? 'Samples' : 'No project at hand? Try a sample'}</h3>
          <div>
            {samples.map((p) => (
              <Link key={p.id} to={`/playground/p/${p.id}`} className="sample">
                <span className="project-tech">{ICONS[p.stack].map((i) => <span key={i.slug} title={i.title}><Brand icon={i} size={16} /></span>)}</span>
                <span className="grow"><b className="truncate">{p.name}</b><small>{p.fileCount.toLocaleString()} files, {p.stackLabel}</small></span>
                <ArrowUpRight size={17} />
              </Link>
            ))}
          </div>
        </div>
      )}
      {comparing && <Compare projects={mine} onClose={() => setComparing(false)} />}
    </section>
  );
}

function Card({ p }: { p: LabProject }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [confirm, setConfirm] = useState(false);
  const del = useMutation({
    mutationFn: () => api(p.owned ? `/api/lab/projects/${p.id}` : `/api/lab/shared/${p.id}`, { method: 'DELETE' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.labProjects });
      toast(p.owned ? 'Project deleted' : 'Removed from your list');
    },
    onError: (e) => toast(e.message, 'error'),
  });
  return (
    <article className="project">
      <Cover p={p} />
      <div className="project-text">
        <h3 className="serif"><Link to={`/playground/p/${p.id}`}>{p.name}</Link><ArrowUpRight size={18} /></h3>
        <p>{p.description || `${p.fileCount.toLocaleString()} files, ${p.totalLines.toLocaleString()} lines of ${p.stackLabel}.`}</p>
        <div className="project-foot">
          <span className="project-tech">{ICONS[p.stack].map((i) => <span key={i.slug} title={i.title}><Brand icon={i} size={15} /></span>)}{!ICONS[p.stack].length && p.stackLabel}</span>
          <span className="status small">{p.sharedBy ? `From ${p.sharedBy}` : formatDate(p.createdAt)}</span>
        </div>
      </div>
      <button type="button" className="project-del" aria-label={p.owned ? `Delete ${p.name}` : `Remove ${p.name} from my list`} onClick={() => setConfirm(true)}><Trash2 size={15} /></button>
      {confirm && (
        <ConfirmDialog title={p.owned ? 'Delete project' : 'Remove from your list'} danger confirmLabel={p.owned ? 'Delete' : 'Remove'}
          body={p.owned ? <>“{p.name}” and your progress on it are deleted for good. Friends you shared it with lose it too.</> : <>“{p.name}” leaves your list. Your friend keeps it, and you can open their link again later.</>}
          onClose={() => setConfirm(false)} onConfirm={() => { setConfirm(false); del.mutate(); }} />
      )}
    </article>
  );
}

const ICONS: Record<LabProject['stack'], SimpleIcon[]> = {
  SPRING: [siOpenjdk, siSpringboot], JAVA: [siOpenjdk], NEXTJS: [siReact, siNextdotjs], NODE: [siNodedotjs], REACT: [siReact], WEB: [siHtml5], OTHER: [],
};

// ------------------------------------------------------------------------------------ covers

const PARTS: Record<LabProject['stack'], string[]> = {
  SPRING: ['controller', 'service', 'repository', 'database'],
  JAVA: ['main', 'classes', 'output'],
  NEXTJS: ['page', 'action', 'api', 'database'],
  NODE: ['route', 'handler', 'database'],
  REACT: ['page', 'component', 'state'],
  WEB: ['html', 'css', 'script'],
  OTHER: ['input', 'code', 'output'],
};

/** A small drawing of the way through the project. The number of files decides how it is laid out, so covers differ. */
export function Cover({ p }: { p: Pick<LabProject, 'id' | 'stack' | 'name' | 'fileCount'> }) {
  const parts = PARTS[p.stack];
  const seed = p.fileCount * 7 + p.name.length;
  const w = 82, h = 34, gap = (360 - 36 - w) / (parts.length - 1);
  const boxes = parts.map((name, i) => ({ name, x: 18 + i * gap, y: (i % 2 === Math.round(hash(seed)) ? 32 : 126) + Math.round(hash(seed, i + 1) * 28) }));
  return (
    <svg className="project-cover" viewBox="0 0 360 220" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs><pattern id={`grid-${p.id}`} width="18" height="18" patternUnits="userSpaceOnUse"><path d="M18 0H0V18" fill="none" stroke="#0a0a0a" strokeOpacity=".07" /></pattern></defs>
      <rect width="360" height="220" fill="#fff" /><rect width="360" height="220" fill={`url(#grid-${p.id})`} />
      {boxes.slice(1).map((b, i) => {
        const a = boxes[i]!, x1 = a.x + w / 2, x2 = b.x + w / 2, down = b.y > a.y;
        const y1 = down ? a.y + h : a.y, y2 = down ? b.y - 3 : b.y + h + 3, mid = (y1 + y2) / 2;
        return <g key={b.name} className="cover-wire" style={{ animationDelay: `${i * 140}ms` }}><path d={`M${x1} ${y1}V${mid}H${x2}V${y2}`} pathLength="1" /><path d={down ? `m${x2 - 4} ${y2 - 5} 4 5 4-5` : `m${x2 - 4} ${y2 + 5} 4-5 4 5`} pathLength="1" /></g>;
      })}
      {boxes.map((b, i) => (
        <g key={b.name} className="cover-box" style={{ animationDelay: `${i * 140}ms` }}>
          {b.name === 'database'
            ? <><path d={`M${b.x + 8} ${b.y + 4}v26c0 9 66 9 66 0v-26`} /><ellipse cx={b.x + w / 2} cy={b.y + 4} rx="33" ry="6" /></>
            : <rect x={b.x} y={b.y} width={w} height={h} rx={i === 0 ? h / 2 : 5} />}
          <text x={b.x + w / 2} y={b.y + (b.name === 'database' ? 25 : 21)}>{b.name}</text>
        </g>
      ))}
    </svg>
  );
}

// ------------------------------------------------------------------------------------ comparing

/** Pick an older and a newer version of a project. */
function Compare({ projects, onClose }: { projects: LabProject[]; onClose: () => void }) {
  const navigate = useNavigate();
  // The list is newest first. The likely pair is the newest project that was imported twice, else the last two imports.
  const [pair] = useState(() => {
    const newer = projects.find((p, i) => projects.slice(i + 1).some((q) => q.name === p.name)) ?? projects[0]!;
    const older = projects.find((p, i) => i > projects.indexOf(newer) && p.name === newer.name) ?? projects[1]!;
    return { newer, older };
  });
  const [before, setBefore] = useState(pair.older.id);
  const [after, setAfter] = useState(pair.newer.id);
  const options = projects.map((p) => <option key={p.id} value={p.id}>{p.name}, {formatDate(p.createdAt, { hour: '2-digit', minute: '2-digit' })}</option>);
  return (
    <Window title="Compare two versions" onClose={onClose}>
      <form className="stack" onSubmit={(e) => { e.preventDefault(); navigate(`/playground/c/${before}/${after}`); }}>
        <Field label="Older version"><select className="select" value={before} onChange={(e) => setBefore(e.target.value)}>{options}</select></Field>
        <Field label="Newer version"><select className="select" value={after} onChange={(e) => setAfter(e.target.value)}>{options}</select></Field>
        <Button type="submit" variant="primary" size="lg" disabled={before === after}>Show what changed</Button>
      </form>
    </Window>
  );
}
