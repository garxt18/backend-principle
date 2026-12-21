import { useMutation, useQueries, useQuery } from '@tanstack/react-query';
import { clsx } from 'clsx';
import { AlertTriangle, BookOpenText, CheckCircle2, Eye, Network, RotateCcw, Sparkles } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ErrorState, PageSkeleton } from '../../components/ui';
import { api } from '../../lib/api';
import { checkCode, type Problem } from '../../lib/codeCheck';
import { FileNav } from './FileNav';
import { keys } from '../../lib/queries';
import type { AiExplanation, AiStatus, FileSymbols, Insights, LabFile } from '../../lib/types';

type Pane = 'explain' | 'impact' | 'preview';

/**
 * Study one file in a split screen: the code on the left (edit it freely, nothing is saved to the server) and on
 * the right what each block does, what your edit affects across the project, and a live preview for HTML/CSS.
 */
export default function Study() {
  const { fileId = '' } = useParams();
  const file = useQuery({ queryKey: keys.labFile(fileId), queryFn: () => api<LabFile>(`/api/lab/files/${fileId}`) });
  if (file.isPending) return <div className="container"><PageSkeleton /></div>;
  if (file.error && !file.data) return <div className="container page"><ErrorState error={file.error} /></div>;
  return <StudyView key={fileId} file={file.data!} />;
}

const storageKey = (id: string) => `pg-study:${id}`;

function StudyView({ file }: { file: LabFile }) {
  const original = useMemo(() => file.lines.join('\n'), [file.lines]);
  const [code, setCode] = useState(() => localStorage.getItem(storageKey(file.id)) ?? original);
  const [pane, setPane] = useState<Pane>('explain');
  const [caretLine, setCaretLine] = useState(1);
  const editor = useRef<HTMLTextAreaElement>(null);
  const gutter = useRef<HTMLDivElement>(null);
  const leaving = useRef(false);

  const insights = useQuery({ queryKey: keys.labInsights(file.projectId), queryFn: () => api<Insights>(`/api/lab/projects/${file.projectId}/insights`), staleTime: Infinity });
  const symbols = useQuery({ queryKey: keys.labSymbols(file.id), queryFn: () => api<FileSymbols>(`/api/lab/files/${file.id}/symbols`), staleTime: Infinity });

  const edited = code !== original;
  useEffect(() => {
    const t = window.setTimeout(() => {
      try {
        if (edited) localStorage.setItem(storageKey(file.id), code);
        else localStorage.removeItem(storageKey(file.id));
      } catch {
        // Browser storage is full: the edit still works, it just will not be there after a reload.
      }
    }, 300);
    return () => window.clearTimeout(t);
  }, [code, edited, file.id]);

  const problems = useMemo(() => checkCode(file.path, code, symbols.data), [file.path, code, symbols.data]);
  const problemLines = useMemo(() => new Set(problems.map((p) => p.line).filter((l): l is number => l != null)), [problems]);
  const blocks = useMemo(() => locateBlocks(file, code), [file, code]);
  const active = blocks.find((b) => caretLine >= b.start && caretLine <= b.end);
  const lineCount = code.split('\n').length;
  const previewable = /\.(html?|css)$/i.test(file.path);

  const goTo = (line: number) => {
    const ta = editor.current;
    if (!ta) return;
    const lines = code.split('\n');
    const offset = lines.slice(0, line - 1).reduce((n, l) => n + l.length + 1, 0);
    ta.focus();
    ta.setSelectionRange(offset, offset);
    const lineHeight = parseFloat(getComputedStyle(ta).lineHeight) || 20;
    ta.scrollTop = Math.max(0, (line - 4) * lineHeight);
    setCaretLine(line);
  };
  // Links from the search, the architecture and the error helper point at one line.
  const [params] = useSearchParams();
  const wantedLine = Number(params.get('line')) || null;
  useEffect(() => {
    if (wantedLine) goTo(Math.min(wantedLine, code.split('\n').length));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per link, not again after every typed letter
  }, [wantedLine]);
  const trackCaret = () => {
    const ta = editor.current;
    if (ta) setCaretLine(ta.value.slice(0, ta.selectionStart).split('\n').length);
  };
  const reset = () => {
    setCode(original);
    localStorage.removeItem(storageKey(file.id));
  };

  return (
    <div className="study">
      <FileNav file={file} mode="study" />
      <header className="study-head">
        <div>
          <h1 className="mono">{file.path}</h1>
          <p className="small subtle">{file.layerLabel} · {file.lineCount} lines{edited && <span className="study-edited"> · edited in this browser</span>}</p>
        </div>
        {edited && <button className="btn btn-sm btn-outline" onClick={reset}><RotateCcw size={14} /> Undo my edits</button>}
      </header>

      <div className="study-split">
        <section className="study-code" aria-label="Code">
          <div className="study-code-bar">
            <span className="tiny subtle">Edit anything. Your changes stay in this browser and never touch the uploaded project. Tab indents; press Esc, then Tab, to leave the editor.</span>
            <span className={clsx('study-status', problems.length ? 'bad' : 'ok')}>
              {problems.length ? <><AlertTriangle size={13} /> {problems.length} problem{problems.length === 1 ? '' : 's'}</> : <><CheckCircle2 size={13} /> No problems found</>}
            </span>
          </div>
          <div className="study-editor">
            <div className="study-gutter" ref={gutter} aria-hidden>
              {Array.from({ length: lineCount }, (_, i) => i + 1).map((n) => (
                <div key={n} className={clsx('g-line', problemLines.has(n) && 'g-bad', active && n >= active.start && n <= active.end && 'g-active')}>{n}</div>
              ))}
            </div>
            <textarea
              ref={editor}
              className="study-textarea mono"
              value={code}
              spellCheck={false}
              autoCapitalize="off"
              autoCorrect="off"
              wrap="off"
              aria-label={`Code of ${file.path}`}
              onChange={(e) => { setCode(e.target.value); trackCaret(); }}
              onKeyUp={trackCaret}
              onClick={trackCaret}
              onBlur={() => { leaving.current = false; }}
              onScroll={(e) => { if (gutter.current) gutter.current.scrollTop = e.currentTarget.scrollTop; }}
              onKeyDown={(e) => {
                // Tab indents, so without a way out keyboard users would be stuck here: Escape, then Tab, leaves.
                if (e.key === 'Escape') leaving.current = true;
                else if (e.key !== 'Tab') leaving.current = false;
                if (e.key === 'Tab' && !e.shiftKey && !leaving.current) {
                  e.preventDefault();
                  const ta = e.currentTarget;
                  const { selectionStart: s, selectionEnd: end } = ta;
                  const next = code.slice(0, s) + '  ' + code.slice(end);
                  setCode(next);
                  requestAnimationFrame(() => ta.setSelectionRange(s + 2, s + 2));
                }
              }}
            />
          </div>
        </section>

        <section className="study-side" aria-label="What this code does">
          <nav className="u-tabs study-tabs">
            <PaneTab id="explain" pane={pane} setPane={setPane} icon={<BookOpenText size={15} />}>Explain</PaneTab>
            <PaneTab id="impact" pane={pane} setPane={setPane} icon={<Network size={15} />} badge={problems.length || undefined}>What it affects</PaneTab>
            <PaneTab id="preview" pane={pane} setPane={setPane} icon={<Eye size={15} />}>Preview</PaneTab>
          </nav>
          <div className="study-pane" key={pane}>
            {pane === 'explain' && <ExplainPane file={file} code={code} edited={edited} blocks={blocks} active={active} goTo={goTo} />}
            {pane === 'impact' && <ImpactPane file={file} problems={problems} goTo={goTo} insights={insights.data} symbols={symbols.data} loading={insights.isPending || symbols.isPending} />}
            {pane === 'preview' && (previewable
              ? <PreviewPane file={file} code={code} insights={insights.data} symbols={symbols.data} />
              : <NoPreview file={file} />)}
          </div>
        </section>
      </div>
    </div>
  );
}

function PaneTab({ id, pane, setPane, icon, badge, children }: { id: Pane; pane: Pane; setPane: (p: Pane) => void; icon: ReactNode; badge?: number; children: ReactNode }) {
  return (
    <button className={clsx('u-tab', pane === id && 'on')} onClick={() => setPane(id)} aria-current={pane === id}>
      {icon} {children}{badge ? <span className="study-badge">{badge}</span> : null}
    </button>
  );
}

// ---------------------------------------------------------------------------------------------------- explain

interface Block { start: number; end: number; kind: string; name: string; summary: string }

/** The saved file's outline, moved to where each block now sits in the edited code, with an end line. */
function locateBlocks(file: LabFile, code: string): Block[] {
  const lines = code.split('\n');
  const items = file.outline.items.filter((i) => i.kind !== 'imports');
  const starts = items.map((item) => {
    const word = item.name.replace(/\(\)$/, '').split(/[\s:]/)[0] ?? '';
    if (!word || lines[item.line - 1]?.includes(word)) return item.line;
    let best = item.line;
    let distance = Infinity;
    lines.forEach((l, i) => {
      if (l.includes(word) && Math.abs(i + 1 - item.line) < distance) {
        distance = Math.abs(i + 1 - item.line);
        best = i + 1;
      }
    });
    return best;
  });
  return items.map((item, i) => {
    const later = starts.filter((s) => s > starts[i]!);
    return { ...item, start: starts[i]!, end: later.length ? Math.min(...later) - 1 : lines.length };
  }).sort((a, b) => a.start - b.start);
}

function ExplainPane({ file, code, edited, blocks, active, goTo }: { file: LabFile; code: string; edited: boolean; blocks: Block[]; active?: Block; goTo: (l: number) => void }) {
  const ai = useQuery({ queryKey: keys.labAi, queryFn: () => api<AiStatus>('/api/lab/ai/status'), staleTime: 60_000 });
  const [answer, setAnswer] = useState<{ focus: string | null; result: AiExplanation } | null>(null);
  const ask = useMutation({
    mutationFn: (focus: string | null) => api<AiExplanation>(`/api/lab/files/${file.id}/ai-explain`, {
      method: 'POST', body: { code: edited ? code : null, focus },
    }).then((result) => ({ focus, result })),
    onSuccess: (r) => { setAnswer(r); void ai.refetch(); },
  });
  const aiOn = ai.data?.enabled;
  const left = ai.data ? ai.data.dailyLimit - ai.data.usedToday : 0;

  return (
    <div className="stack">
      <div className="study-purpose">
        <span className="eyebrow">What this file is for</span>
        <p>{file.outline.purpose}</p>
      </div>

      <div className="study-ai">
        {aiOn ? (
          <>
            <button className="btn btn-sm btn-primary" disabled={ask.isPending || left <= 0} onClick={() => ask.mutate(null)}>
              <Sparkles size={14} /> {ask.isPending && ask.variables === null ? 'Explaining…' : `Explain the whole file with AI${edited ? ' (my edited version)' : ''}`}
            </button>
            <span className="tiny subtle">{left > 0 ? `${left} of ${ai.data!.dailyLimit} AI answers left today` : 'No AI answers left today. The explanations below are free.'}</span>
          </>
        ) : (
          <span className="tiny subtle"><Sparkles size={12} /> These explanations are worked out without AI. Full AI explanations switch on when the admin adds an API key.</span>
        )}
      </div>
      {ask.error && <p className="study-error small">{(ask.error as Error).message}</p>}
      {answer && (
        <div className="study-answer">
          <div className="row-between">
            <span className="eyebrow"><Sparkles size={12} /> AI explanation{answer.focus ? ` of ${answer.focus}` : ''}</span>
            <button className="btn btn-sm btn-ghost" onClick={() => setAnswer(null)}>Close</button>
          </div>
          <Markdown text={answer.result.text} />
        </div>
      )}

      <div className="stack-sm">
        <span className="eyebrow">Blocks in this file{edited ? ' (from the saved version, moved to match your edits)' : ''}</span>
        {blocks.length === 0 && <p className="small subtle">This file has no functions or classes to break down. Open Rebuild by typing for a line-by-line walk-through.</p>}
        {blocks.map((b) => (
          <div key={`${b.start}-${b.name}`} className={clsx('study-block', active === b && 'on')}>
            <button className="study-block-main" onClick={() => goTo(b.start)}>
              <span className="study-kind">{b.kind}</span>
              <span className="mono study-name">{b.name}</span>
              <span className="tiny subtle nowrap">lines {b.start}–{b.end}</span>
            </button>
            <p className="small">{b.summary}</p>
            {aiOn && left > 0 && (
              <button className="link tiny" disabled={ask.isPending} onClick={() => ask.mutate(b.name)}>
                {ask.isPending && ask.variables === b.name ? 'Asking…' : 'Ask AI about this block'}
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Just enough markdown for an AI answer: headings, bullets, `code` and **bold**. No HTML is ever injected. */
function Markdown({ text }: { text: string }) {
  const out: ReactNode[] = [];
  let bullets: string[] = [];
  const flush = () => {
    if (bullets.length) out.push(<ul key={out.length}>{bullets.map((b, i) => <li key={i}>{inline(b)}</li>)}</ul>);
    bullets = [];
  };
  text.split('\n').forEach((raw) => {
    const line = raw.trimEnd();
    if (/^\s*[-*]\s+/.test(line)) { bullets.push(line.replace(/^\s*[-*]\s+/, '')); return; }
    flush();
    if (/^#{1,4}\s+/.test(line)) out.push(<h4 key={out.length}>{inline(line.replace(/^#+\s+/, ''))}</h4>);
    else if (line.trim() && !line.startsWith('```')) out.push(<p key={out.length}>{inline(line)}</p>);
  });
  flush();
  return <div className="md">{out}</div>;
}

function inline(s: string): ReactNode[] {
  return s.split(/(`[^`]+`|\*\*[^*]+\*\*)/g).filter(Boolean).map((part, i) =>
    part.startsWith('`') ? <code key={i}>{part.slice(1, -1)}</code>
      : part.startsWith('**') ? <strong key={i}>{part.slice(2, -2)}</strong>
        : <span key={i}>{part}</span>);
}

// ---------------------------------------------------------------------------------------------------- impact

function ImpactPane({ file, problems, goTo, insights, symbols, loading }: { file: LabFile; problems: Problem[]; goTo: (l: number) => void; insights?: Insights; symbols?: FileSymbols; loading: boolean }) {
  if (loading) return <PageSkeleton />;
  const ids = new Map((insights?.files ?? []).map((f) => [f.path, f.id]));
  const info = insights?.files.find((f) => f.path === file.path);
  const endpoints = (insights?.endpoints ?? []).filter((e) => e.file === file.path);
  const callers = (insights?.apiCalls ?? []).filter((c) => c.endpointFile === file.path);
  const calls = (insights?.apiCalls ?? []).filter((c) => c.file === file.path);
  const tables = (insights?.database.tables ?? []).filter((t) => t.file === file.path);
  const objects = (insights?.database.objects ?? []).filter((o) => o.file === file.path);
  const env = (insights?.envVars ?? []).filter((v) => v.usedIn.includes(file.path));
  const exported = (symbols?.exports ?? []).filter((e) => e.usedIn.length > 0);
  const nothing = !symbols?.dependents.length && !info?.uses.length && !endpoints.length && !calls.length && !tables.length && !objects.length;

  return (
    <div className="stack">
      <div>
        <span className="eyebrow">Problems in your edit</span>
        {problems.length === 0 ? (
          <p className="small study-ok"><CheckCircle2 size={14} /> Nothing looks broken. These checks catch unclosed brackets and strings, broken JSON, and names other files still need.</p>
        ) : (
          <ul className="study-problems">
            {problems.map((p, i) => (
              <li key={i}>
                {p.line != null ? <button className="link mono tiny" onClick={() => goTo(p.line!)}>line {p.line}</button> : null}
                <span className="small">{p.message}</span>
                {p.elsewhere && (
                  <ul className="study-elsewhere">
                    {p.elsewhere.map((u) => <li key={u.id}><Link className="link mono tiny" to={`/playground/s/${u.id}`}>{u.path}</Link><span className="tiny subtle"> line {u.lines.join(', ')}</span></li>)}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {nothing && <p className="small subtle">No other file in this project uses this one, so a change here stays here.</p>}

      {endpoints.length > 0 && (
        <ImpactList title="API endpoints in this file" note="Change these and every page that calls them is affected.">
          {endpoints.map((e) => (
            <li key={e.method + e.path}>
              <span className={`method m-${e.method.toLowerCase()}`}>{e.method}</span> <span className="mono small">{e.path}</span>
              {callers.filter((c) => c.url && sameEndpoint(c.url, e.path)).map((c) => <FileLink key={c.file + c.url} path={c.file} ids={ids} note="calls it" />)}
            </li>
          ))}
        </ImpactList>
      )}

      {symbols && symbols.dependents.length > 0 && (
        <ImpactList title={`Files that use this file (${symbols.dependents.length})`} note="If you rename or remove something they use, they break.">
          {symbols.dependents.map((d) => <li key={d.id}><Link className="link mono small" to={`/playground/s/${d.id}`}>{d.path}</Link></li>)}
        </ImpactList>
      )}

      {exported.length > 0 && (
        <ImpactList title="What they use from it" note="Each name, and the lines in other files that depend on it.">
          {exported.map((e) => (
            <li key={e.name}>
              <button className="link mono small" onClick={() => goTo(e.line)}>{e.name}{e.kind === 'function' || e.kind === 'method' ? '()' : ''}</button>
              <span className="tiny subtle"> used in {e.usedIn.map((u) => `${short(u.path)} (line ${u.lines.slice(0, 4).join(', ')}${u.lines.length > 4 ? '…' : ''})`).join(', ')}</span>
            </li>
          ))}
        </ImpactList>
      )}

      {info && info.uses.length > 0 && (
        <ImpactList title={`This file depends on (${info.uses.length})`} note="A change in one of these can break this file.">
          {info.uses.map((p) => <li key={p}><FileLink path={p} ids={ids} /></li>)}
        </ImpactList>
      )}

      {calls.length > 0 && (
        <ImpactList title="Requests this file sends">
          {calls.map((c, i) => (
            <li key={i}><span className={`method m-${c.method.toLowerCase()}`}>{c.method}</span> <span className="mono small">{c.url}</span>
              {c.endpointFile ? <FileLink path={c.endpointFile} ids={ids} note="answers it" /> : <span className="tiny subtle"> (no matching endpoint found in this project)</span>}
            </li>
          ))}
        </ImpactList>
      )}

      {(tables.length > 0 || objects.length > 0) && (
        <ImpactList title="Database objects defined here" note="Code everywhere that reads these tables depends on their columns.">
          {tables.map((t) => <li key={t.name}><span className="mono small">{t.name}</span><span className="tiny subtle"> table, {t.columns.length} columns</span></li>)}
          {objects.map((o) => <li key={o.kind + o.name}><span className="mono small">{o.name}</span><span className="tiny subtle"> {o.kind.toLowerCase()}{o.on ? ` on ${o.on}` : ''}</span></li>)}
        </ImpactList>
      )}

      {env.length > 0 && (
        <ImpactList title="Environment variables it reads" note="Set these on the host, never in the code.">
          {env.map((v) => <li key={v.name}><span className="mono small">{v.name}</span>{v.secret && <span className="tiny subtle"> secret</span>}</li>)}
        </ImpactList>
      )}
    </div>
  );
}

function ImpactList({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <div>
      <span className="eyebrow">{title}</span>
      {note && <p className="tiny subtle">{note}</p>}
      <ul className="study-list">{children}</ul>
    </div>
  );
}

function FileLink({ path, ids, note }: { path: string; ids: Map<string, string>; note?: string }) {
  const id = ids.get(path);
  return (
    <span className="study-filelink">
      {id ? <Link className="link mono tiny" to={`/playground/s/${id}`}>{path}</Link> : <span className="mono tiny">{path}</span>}
      {note && <span className="tiny subtle"> {note}</span>}
    </span>
  );
}

const short = (p: string) => p.split('/').pop() ?? p;
const norm = (u: string) => u.split('?')[0]!.replace(/\$\{[^}]+\}|:\w+|\{[^}]+\}|\[[^\]]+\]/g, '*').replace(/\/+$/, '');
const sameEndpoint = (url: string, path: string) => norm(url).endsWith(norm(path)) || norm(path).endsWith(norm(url));

// ---------------------------------------------------------------------------------------------------- preview

const CSP = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:">`;

const SAMPLE = `<main style="padding:24px;font-family:system-ui">
<h1>Heading 1</h1><h2>Heading 2</h2><p>A paragraph with a <a href="#">link</a> and <strong>bold</strong> text.</p>
<button>Button</button> <input placeholder="Input"> <ul><li>List item</li><li>List item</li></ul>
<div class="card container"><p>.card .container</p></div></main>`;

function PreviewPane({ file, code, insights, symbols }: { file: LabFile; code: string; insights?: Insights; symbols?: FileSymbols }) {
  const isCss = /\.css$/i.test(file.path);
  // For a CSS file, show it applied to the first HTML page that links it.
  const host = isCss ? symbols?.dependents.find((d) => /\.html?$/i.test(d.path)) : undefined;
  const htmlId = isCss ? host?.id : file.id;
  const htmlPath = isCss ? host?.path : file.path;
  const linkedCss = (insights?.files.find((f) => f.path === htmlPath)?.uses ?? []).filter((p) => /\.css$/i.test(p) && p !== file.path);
  const cssIds = linkedCss.map((p) => insights?.files.find((f) => f.path === p)?.id).filter((x): x is string => !!x);
  const loaded = useQueries({
    queries: [...(isCss && htmlId ? [htmlId] : []), ...cssIds].map((id) => ({
      queryKey: keys.labFile(id), queryFn: () => api<LabFile>(`/api/lab/files/${id}`), staleTime: Infinity,
    })),
  });

  const doc = useMemo(() => {
    const contents = new Map(loaded.filter((q) => q.data).map((q) => [q.data!.path, q.data!.lines.join('\n')]));
    let html = isCss ? (htmlPath ? contents.get(htmlPath) ?? '' : SAMPLE) : code;
    const css = new Map(linkedCss.map((p) => [p, contents.get(p) ?? '']));
    if (isCss) css.set(file.path, code);
    // Replace <link rel="stylesheet" href="..."> of project files with the (edited) CSS itself.
    html = html.replace(/<link\b[^>]*href=["']([^"']+\.css)["'][^>]*>/gi, (tag, href: string) => {
      const name = href.replace(/^\.?\//, '');
      const match = [...css.keys()].find((p) => p === name || p.endsWith('/' + name.split('/').pop()));
      return match ? `<style>${css.get(match)!.replace(/<\/style/gi, '<\\/style')}</style>` : tag;
    });
    if (isCss && !htmlPath) html = `<style>${code.replace(/<\/style/gi, '<\\/style')}</style>${html}`;
    return /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, (h) => h + CSP) : CSP + html;
  }, [loaded, isCss, htmlPath, code, file.path, linkedCss]);

  return (
    <div className="stack-sm">
      <p className="tiny subtle">
        {isCss ? (htmlPath ? <>Your CSS applied to <span className="mono">{htmlPath}</span>. It updates as you type.</> : 'No page in this project links this stylesheet, so it is shown on sample elements.')
          : 'Your HTML, with the project\'s stylesheets. It updates as you type.'}{' '}
        Scripts and outside images don't run here, so the preview shows layout and styling only.
      </p>
      <iframe className="study-preview" title="Preview" sandbox="" srcDoc={doc} />
    </div>
  );
}

function NoPreview({ file }: { file: LabFile }) {
  const frontend = file.track === 'FRONTEND' || /\.(tsx|jsx|vue|svelte)$/i.test(file.path);
  return (
    <div className="study-nopreview">
      <Eye size={20} />
      {frontend ? (
        <p className="small">A live preview of React and other components needs the whole app running, which comes later. For now, <strong>What it affects</strong> shows which pages and endpoints your edit touches, and the problems list catches what would break the build.</p>
      ) : (
        <p className="small">This is backend code: it runs on the server, so there is no screen to preview. <strong>What it affects</strong> shows the endpoints it serves, the pages that call them, the tables it touches and the files that would stop compiling.</p>
      )}
    </div>
  );
}
