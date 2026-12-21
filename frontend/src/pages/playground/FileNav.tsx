import { useQuery } from '@tanstack/react-query';
import { clsx } from 'clsx';
import { ArrowLeft, ArrowRight, BookOpenText, CheckCircle2, ChevronDown, ChevronRight, Keyboard, Search } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { keys } from '../../lib/queries';
import { rememberPlace } from '../../lib/ui';
import type { LabFile, LabFileEntry, LabProjectDetail } from '../../lib/types';

type Mode = 'type' | 'study';

/** Where the project page lists this file, so "back" lands on the file list and not on the overview. */
export function trackListHref(projectId: string, track: string, layer?: string) {
  return `/playground/p/${projectId}?tab=retype&track=${track}${layer ? `#layer-${track}-${layer}` : ''}`;
}

/**
 * The path bar above a file: Projects › project › Backend › Controllers › File.java, with previous / next file
 * buttons and a picker to jump to any file in the same track. Works for both the typing and the study view.
 */
export function FileNav({ file, mode }: { file: LabFile; mode: Mode }) {
  const detail = useQuery({ queryKey: keys.labProject(file.projectId), queryFn: () => api<LabProjectDetail>(`/api/lab/projects/${file.projectId}`) });
  const base = mode === 'type' ? '/playground/f/' : '/playground/s/';
  const other = mode === 'type' ? '/playground/s/' : '/playground/f/';
  const track = detail.data?.files.filter((f) => f.track === file.track) ?? [];
  const index = track.findIndex((f) => f.id === file.id);
  const prev = index > 0 ? track[index - 1] : undefined;
  const next = index >= 0 && index < track.length - 1 ? track[index + 1] : undefined;
  const prevId = prev?.id ?? file.previousFileId;
  const nextId = next?.id ?? file.nextFileId;
  const navigate = useNavigate();

  // [ and ] jump to the previous / next file when you are not typing in a box.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea, select, [contenteditable]') || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === '[' && prevId) navigate(base + prevId);
      if (e.key === ']' && nextId) navigate(base + nextId);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [base, prevId, nextId, navigate]);

  const name = file.path.split('/').pop() ?? file.path;
  const project = detail.data?.project.name;
  const { user } = useAuth();
  // The home page offers to continue here.
  useEffect(() => {
    if (user && project) rememberPlace(user.id, { href: base + file.id, title: name, project });
  }, [user, project, base, file.id, name]);
  const folder = file.path.includes('/') ? file.path.slice(0, file.path.lastIndexOf('/')) : '';
  const trackLabel = file.track === 'FRONTEND' ? 'Frontend' : 'Backend';

  return (
    <div className="file-nav">
      <nav className="crumbs" aria-label="Where you are">
        <Link to="/#projects" className="crumb">Projects</Link>
        <ChevronRight size={14} className="crumb-sep" />
        <Link to={trackListHref(file.projectId, file.track)} className="crumb crumb-strong">{detail.data?.project.name ?? 'Project'}</Link>
        <ChevronRight size={14} className="crumb-sep" />
        <Link to={trackListHref(file.projectId, file.track)} className="crumb">{trackLabel}</Link>
        <ChevronRight size={14} className="crumb-sep" />
        <Link to={trackListHref(file.projectId, file.track, file.layer)} className="crumb">{file.layerLabel}</Link>
        <ChevronRight size={14} className="crumb-sep" />
        <FilePicker current={file} files={track} base={base} label={name} title={folder ? `${folder}/` : undefined} />
      </nav>
      <div className="file-nav-actions">
        <Link to={other + file.id} className="btn btn-sm btn-ghost" title={mode === 'type' ? 'Edit the code and see what it affects' : 'Retype it line by line'}>
          {mode === 'type' ? <><BookOpenText size={14} /> Study view</> : <><Keyboard size={14} /> Rebuild by typing</>}
        </Link>
        <div className="pager">
          {prevId ? <Link to={base + prevId} className="btn btn-sm btn-outline" title={prev ? `${prev.path}  ( [ )` : 'Previous file'}><ArrowLeft size={14} /> Previous</Link>
            : <span className="btn btn-sm btn-outline is-disabled" aria-disabled><ArrowLeft size={14} /> Previous</span>}
          {index >= 0 && <span className="tiny subtle nowrap">{index + 1} / {track.length}</span>}
          {nextId ? <Link to={base + nextId} className="btn btn-sm btn-outline" title={next ? `${next.path}  ( ] )` : 'Next file'}>Next <ArrowRight size={14} /></Link>
            : <span className="btn btn-sm btn-outline is-disabled" aria-disabled>Next <ArrowRight size={14} /></span>}
        </div>
      </div>
    </div>
  );
}

/** The last crumb: a searchable list of every file in this track, grouped by layer like folders. */
function FilePicker({ current, files, base, label, title }: { current: LabFile; files: LabFileEntry[]; base: string; label: string; title?: string }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const box = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
  }, [open]);

  useEffect(() => {
    if (open) box.current?.querySelector('.picker-item.on')?.scrollIntoView({ block: 'center' });
  }, [open]);

  const groups = useMemo(() => {
    const term = q.trim().toLowerCase();
    const map = new Map<string, LabFileEntry[]>();
    files.filter((f) => !term || f.path.toLowerCase().includes(term))
      .forEach((f) => map.set(f.layerLabel, [...(map.get(f.layerLabel) ?? []), f]));
    return [...map.entries()];
  }, [files, q]);

  return (
    <div className="picker" ref={box}>
      <button className="crumb crumb-current mono" onClick={() => setOpen((o) => !o)} aria-expanded={open} title={title ? title + label : label}>
        {title && <span className="crumb-folder">{title}</span>}{label} <ChevronDown size={13} />
      </button>
      {open && (
        <div className="picker-pop" role="dialog" aria-label="Jump to a file">
          <label className="picker-search">
            <Search size={14} />
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a file…" aria-label="Find a file"
              onKeyDown={(e) => {
                const first = groups[0]?.[1][0];
                if (e.key === 'Enter' && first) { setOpen(false); navigate(base + first.id); }
              }} />
          </label>
          <div className="picker-list">
            {groups.length === 0 && <p className="tiny subtle" style={{ padding: 10 }}>No file matches.</p>}
            {groups.map(([layer, list]) => (
              <div key={layer}>
                <div className="picker-group">{layer}</div>
                {list.map((f) => (
                  <Link key={f.id} to={base + f.id} onClick={() => setOpen(false)} className={clsx('picker-item', f.id === current.id && 'on')}>
                    {f.completed ? <CheckCircle2 size={13} color="var(--success)" /> : <span className="picker-dot" />}
                    <span className="mono">{f.path}</span>
                  </Link>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
