import { useQuery } from '@tanstack/react-query';
import { clsx } from 'clsx';
import {
  ArrowDown, ArrowDownToLine, ArrowUpFromLine, Archive, BookOpen, Brain, ChevronDown, ClipboardList, Cloud, Compass, Gauge, Mail, Monitor,
  Pause, Play, Power, ShieldCheck, TriangleAlert, Truck, Warehouse, Wrench, type LucideIcon,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Skeleton } from '../../../components/ui';
import { api } from '../../../lib/api';
import { plural } from '../../../lib/format';
import { keys } from '../../../lib/queries';
import type { LabFile, Story as StoryData, StoryStage } from '../../../lib/types';

export const STAGE_ICON: Record<string, LucideIcon> = {
  screen: Monitor, messenger: Mail, guard: ShieldCheck, desk: Compass, forms: ClipboardList, brain: Brain, librarian: BookOpen,
  blueprint: Archive, storeroom: Warehouse, outside: Cloud, power: Power, shelves: Wrench, inspector: Gauge, delivery: Truck,
};

const FILES_SHOWN = 8;

/**
 * The project in the order a request travels: on the left the layers as a stack you can walk down, on the right one
 * layer explained - first the idea, then how the technology does it, then the real files and what is inside them.
 */
export function Story({ story, fileIds, stage, onStage }: { story: StoryData; fileIds: Map<string, string>; stage: string | null; onStage: (id: string) => void }) {
  const all = [...story.stages, ...story.helpers];
  const current = all.find((s) => s.id === stage) ?? all[0];
  const [playing, setPlaying] = useState(false);
  const index = story.stages.findIndex((s) => s.id === current?.id);

  useEffect(() => {
    if (!playing) return;
    const next = story.stages[index + 1];
    const t = window.setTimeout(() => { if (next) onStage(next.id); else setPlaying(false); }, 3800);
    return () => window.clearTimeout(t);
  }, [playing, index, story.stages, onStage]);

  if (!current) return <div className="card muted">{story.oneLine}</div>;
  const pick = (id: string) => { setPlaying(false); onStage(id); };
  const walk = () => {
    if (playing) { setPlaying(false); return; }
    if (index < 0 || index === story.stages.length - 1) onStage(story.stages[0]!.id);
    setPlaying(true);
  };

  return (
    <div className="story">
      <div className="story-stack">
        {story.stages.length > 1 && <Button size="sm" variant="primary" onClick={walk}>{playing ? <><Pause size={14} /> Pause</> : <><Play size={14} /> Walk me through</>}</Button>}
        <ol>
          {story.stages.map((s, i) => (
            <li key={s.id} style={{ animationDelay: `${i * 55}ms` }}>
              <StageButton stage={s} on={current.id === s.id} passed={index > i} onClick={() => pick(s.id)} />
              {i < story.stages.length - 1 && <span className={clsx('story-link', index === i + 1 && 'on')} aria-hidden><ArrowDown size={14} /></span>}
            </li>
          ))}
        </ol>
        {story.helpers.length > 0 && (
          <>
            <h3 className="story-sub">Working in the background</h3>
            <div className="story-helpers">{story.helpers.map((s) => <StageButton key={s.id} stage={s} on={current.id === s.id} onClick={() => pick(s.id)} />)}</div>
          </>
        )}
      </div>
      <StageDetail key={current.id} stage={current} fileIds={fileIds} />
    </div>
  );
}

function StageButton({ stage, on, passed, onClick }: { stage: StoryStage; on: boolean; passed?: boolean; onClick: () => void }) {
  const Icon = STAGE_ICON[stage.id] ?? Cloud;
  return (
    <button type="button" className={clsx('stage', `s-${stage.id}`, on && 'on', passed && 'passed')} aria-pressed={on} onClick={onClick}>
      <span className="stage-icon"><Icon size={20} /></span>
      <span className="grow"><strong>{stage.nickname}</strong><small>{stage.technology}</small></span>
    </button>
  );
}

function StageDetail({ stage, fileIds }: { stage: StoryStage; fileIds: Map<string, string> }) {
  const Icon = STAGE_ICON[stage.id] ?? Cloud;
  const [all, setAll] = useState(false);
  const panel = useRef<HTMLElement>(null);
  const shown = useRef(false);
  // On phones the text is below the list: bring it into view after a tap (but not when the page opens).
  useEffect(() => {
    if (shown.current) return;
    shown.current = true;
    const box = panel.current?.getBoundingClientRect();
    if (box && window.scrollY > 0 && box.top > window.innerHeight * 0.75) panel.current!.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);
  const files = all ? stage.parts : stage.parts.slice(0, FILES_SHOWN);
  return (
    <section className={clsx('stage-detail', `s-${stage.id}`)} ref={panel} aria-live="polite">
      <header>
        <span className="stage-icon big"><Icon size={30} /></span>
        <div><h2>{stage.nickname}</h2><span className="stage-tech">{stage.technology}</span></div>
      </header>
      <p className="stage-think">{stage.thinking}</p>
      <div className="stage-io">
        <div><ArrowDownToLine size={16} /><span><b>Comes in</b>{stage.receives}</span></div>
        <div><ArrowUpFromLine size={16} /><span><b>Goes out</b>{stage.handsOver}</span></div>
      </div>
      <h3>How the technology does it</h3>
      <p>{stage.techJob}</p>
      <p className="stage-without"><TriangleAlert size={16} /><span><b>Without it:</b> {stage.without}</span></p>
      {stage.parts.length > 0 && (
        <>
          <h3>In this project <span className="subtle">{plural(stage.fileCount, stage.id === 'storeroom' ? 'table' : stage.id === 'outside' ? 'service' : 'file')}</span></h3>
          <ul className="stage-files">
            {files.map((p) => <PartRow key={`${p.path}${p.name}`} part={p} fileId={p.path ? fileIds.get(p.path) : undefined} />)}
          </ul>
          {stage.parts.length > FILES_SHOWN && <Button size="sm" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show ${stage.parts.length - FILES_SHOWN} more`}</Button>}
          {all && stage.fileCount > stage.parts.length && <p className="tiny subtle">Only the first {stage.parts.length} are listed here. The search finds all of them.</p>}
        </>
      )}
    </section>
  );
}

/** A file of the layer; opens to show its functions, each with what it does and a link to its line. */
function PartRow({ part, fileId }: { part: StoryStage['parts'][number]; fileId: string | undefined }) {
  const [open, setOpen] = useState(false);
  return (
    <li className={clsx(open && 'open')}>
      <div className="part">
        {fileId ? (
          <button type="button" className="part-open" aria-expanded={open} onClick={() => setOpen(!open)} title="What is inside?">
            <ChevronDown size={15} className={clsx('acc-chevron', open && 'rot')} /><span className="mono">{part.name}</span>
          </button>
        ) : <span className="part-open mono">{part.name}</span>}
        <span className="part-about">{part.about}</span>
        {fileId && <Link to={`/playground/s/${fileId}`} className="btn btn-sm btn-ghost">Study</Link>}
      </div>
      {open && fileId && <Inside fileId={fileId} />}
    </li>
  );
}

function Inside({ fileId }: { fileId: string }) {
  const file = useQuery({ queryKey: keys.labFile(fileId), queryFn: () => api<LabFile>(`/api/lab/files/${fileId}`) });
  if (file.isPending) return <div className="inside"><Skeleton height={44} /></div>;
  if (!file.data) return <div className="inside small muted">{file.error?.message}</div>;
  const items = file.data.outline.items.filter((i) => i.kind !== 'imports');
  return (
    <div className="inside">
      <p className="small">{file.data.outline.purpose}</p>
      {items.length > 0 && (
        <ul>
          {items.map((i) => (
            <li key={`${i.line}${i.name}`}>
              <Link to={`/playground/s/${fileId}?line=${i.line}`}><code>{i.name}</code><span className="tiny subtle">line {i.line}</span></Link>
              <span>{i.summary}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
