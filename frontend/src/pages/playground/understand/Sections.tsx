import { clsx } from 'clsx';
import { AlertTriangle, ArrowRight, Bot, CheckCircle2, Cloud, Database, GitBranch, KeyRound, Lock, ShieldCheck, Sparkles, Zap } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { Insights, InsightSection } from '../../../lib/types';

type I = Insights;

const fileLink = (fileIds: Map<string, string>, path: string) => {
  const id = fileIds.get(path);
  return id ? <Link className="link mono" to={`/playground/f/${id}`}>{path}</Link> : <span className="mono">{path}</span>;
};

/** Overview: what it is built with, where it runs, which variables it needs and what must never reach GitHub. */
export function OverviewSection({ data, fileIds }: { data: I; fileIds: Map<string, string> }) {
  const total = Object.values(data.languages).reduce((a, b) => a + b, 0) || 1;
  const langs = Object.entries(data.languages).filter(([k]) => k !== 'Other').sort((a, b) => b[1] - a[1]);
  return (
    <div className="stack-lg">
      <div className="u-grid">
        <Panel icon={<Zap size={16} />} title="Built with">
          <p className="u-stack">{data.stackLabel}</p>
          <div className="lang-bar" aria-hidden>{langs.map(([k, v]) => <span key={k} style={{ flexGrow: v }} title={`${k}: ${v} files`} />)}</div>
          <div className="lang-list">{langs.map(([k, v]) => <span key={k}><i />{k} <span className="subtle">{Math.round((v * 100) / total)}%</span></span>)}</div>
          {data.database.engine && <p className="small muted" style={{ marginTop: 10 }}>Database: <strong>{data.database.engine}</strong>{data.database.access && <> through {data.database.access}</>}</p>}
        </Panel>
        <Panel icon={<GitBranch size={16} />} title="GitHub">
          <Check ok={data.git.hasGitignore} text={data.git.hasGitignore ? 'Has a .gitignore' : 'No .gitignore'} />
          <Check ok={data.git.ignoresEnv} text={data.git.ignoresEnv ? '.env files are ignored' : '.env is not ignored'} />
          <Check ok={data.git.ignoresDependencies} text={data.git.ignoresDependencies ? 'Dependencies and build output are ignored' : 'node_modules / build output not ignored'} />
          <Check ok={data.git.secretFiles.length === 0} text={data.git.secretFiles.length ? `Real secrets in the upload: ${data.git.secretFiles.join(', ')}` : 'No real .env file in the upload'} />
        </Panel>
      </div>

      {data.services.length > 0 && (
        <section>
          <SectionHead icon={<Cloud size={17} />} title="Where it runs and what it connects to" />
          <div className="u-grid">
            {data.services.map((s) => (
              <Panel key={s.name} title={s.name} tag={s.kind}>
                <p className="tiny subtle">Found from {s.evidence}</p>
                <ul className="u-list">{s.howTo.map((h) => <li key={h}>{h}</li>)}</ul>
              </Panel>
            ))}
          </div>
        </section>
      )}

      <section>
        <SectionHead icon={<KeyRound size={17} />} title={`Environment variables (${data.envVars.length})`} sub="Only the names are shown - values never leave your .env file." />
        {data.envVars.length === 0 ? <p className="small muted">No environment variables found.</p> : (
          <div className="u-table-wrap">
            <table className="u-table">
              <thead><tr><th>Name</th><th>Kind</th><th>In .env.example</th><th>Used in</th></tr></thead>
              <tbody>
                {data.envVars.map((v) => (
                  <tr key={v.name}>
                    <td className="mono">{v.name}</td>
                    <td>{v.publicToBrowser ? <span className="badge badge-warning">sent to browser</span> : v.secret ? <span className="badge badge-danger"><Lock size={11} /> secret</span> : <span className="badge">setting</span>}</td>
                    <td>{v.documented ? <CheckCircle2 size={15} color="var(--success)" /> : <span className="subtle">-</span>}</td>
                    <td className="small">{v.usedIn.slice(0, 3).map((p) => <div key={p}>{fileLink(fileIds, p)}</div>)}{v.usedIn.length > 3 && <span className="subtle">+{v.usedIn.length - 3} more</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section>
        <SectionHead icon={<ShieldCheck size={17} />} title="Git: what to push and what never to push" />
        <ul className="u-list card">{data.git.advice.map((a) => <li key={a}>{a}</li>)}</ul>
      </section>
    </div>
  );
}

/** Backend: entry points first (endpoints), then every backend file grouped by layer, in build order. */
export function BackendSection({ data, fileIds }: { data: I; fileIds: Map<string, string> }) {
  return (
    <div className="stack-lg">
      <section>
        <SectionHead icon={<Zap size={17} />} title={`Endpoints (${data.endpoints.length})`} sub="Every way into the backend. ACTION = a Next.js server action the page calls like a function." />
        {data.endpoints.length === 0 ? <p className="small muted">No endpoints found.</p> : (
          <div className="u-table-wrap">
            <table className="u-table">
              <thead><tr><th>Method</th><th>Path</th><th>Handled by</th><th>Called from</th></tr></thead>
              <tbody>
                {data.endpoints.map((e) => {
                  const callers = data.apiCalls.filter((c) => c.endpointFile === e.file && (c.method === e.method || e.method === 'ANY'));
                  return (
                    <tr key={`${e.method}${e.path}${e.file}`}>
                      <td><span className={clsx('method', `m-${e.method.toLowerCase()}`)}>{e.method}</span></td>
                      <td className="mono">{e.path}</td>
                      <td className="small">{fileLink(fileIds, e.file)} <span className="subtle">· {e.handler}</span></td>
                      <td className="small">{callers.length ? [...new Set(callers.map((c) => c.file))].map((p) => <div key={p}>{fileLink(fileIds, p)}</div>) : <span className="subtle">-</span>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <FileGroups data={data} fileIds={fileIds} sections={['BACKEND']} title="Backend files, in the order they are built" />
      <FileGroups data={data} fileIds={fileIds} sections={['SETUP']} title="Setup: build, config and deployment files" />
    </div>
  );
}

/** Database: tables with their columns and links, plus functions, triggers, policies and how the engine works. */
export function DatabaseSection({ data, fileIds }: { data: I; fileIds: Map<string, string> }) {
  const db = data.database;
  const byKind = (k: string) => db.objects.filter((o) => o.kind === k);
  return (
    <div className="stack-lg">
      <div className="u-grid">
        <Panel icon={<Database size={16} />} title="Engine">
          <p className="u-stack">{db.engine ?? 'Not detected'}</p>
          {db.access && <p className="small muted">Code talks to it through <strong>{db.access}</strong>.</p>}
        </Panel>
        <Panel title="How it works">
          {db.notes.length ? <ul className="u-list">{db.notes.map((n) => <li key={n}>{n}</li>)}</ul> : <p className="small muted">No database setup was found in this project.</p>}
        </Panel>
      </div>

      {db.tables.length > 0 && (
        <section>
          <SectionHead icon={<Database size={17} />} title={`Tables (${db.tables.length})`} sub="PK = primary key, the column that identifies a row. FK = foreign key, a column pointing at a row in another table." />
          <div className="table-cards">
            {db.tables.map((t) => {
              const policies = db.objects.filter((o) => (o.kind === 'POLICY' || o.kind === 'RLS') && o.on === t.name.toLowerCase());
              const incoming = db.relations.filter((r) => r.to === t.name);
              return (
                <div key={t.name} className="table-card" id={`table-${t.name}`}>
                  <header>
                    <strong className="mono">{t.name}</strong>
                    {policies.length > 0 && <span className="badge badge-success" title="Row-level security"><Lock size={11} /> RLS</span>}
                  </header>
                  <ul>
                    {t.columns.map((c) => (
                      <li key={c.name}>
                        <span className="mono">{c.name}</span>
                        <span className="col-type">{c.type}</span>
                        {c.primaryKey && <span className="key pk">PK</span>}
                        {c.references && <a className="key fk" href={`#table-${c.references}`}>FK → {c.references}</a>}
                      </li>
                    ))}
                    {t.columns.length === 0 && <li className="subtle small">Columns are defined in code</li>}
                  </ul>
                  <footer className="tiny subtle">
                    {fileLink(fileIds, t.file)}
                    {incoming.length > 0 && <div>Referenced by {incoming.map((r) => r.from).join(', ')}</div>}
                  </footer>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {(['FUNCTION', 'TRIGGER', 'POLICY', 'EXTENSION'] as const).map((k) => byKind(k).length > 0 && (
        <section key={k}>
          <SectionHead title={{ FUNCTION: 'Functions (RPC)', TRIGGER: 'Triggers', POLICY: 'Row-level security policies', EXTENSION: 'Extensions' }[k]} />
          <div className="u-rows card">
            {byKind(k).map((o) => (
              <div key={`${o.name}${o.on}${o.file}`} className="u-row">
                <span className="mono strong">{o.name}{o.on && <span className="subtle"> on {o.on}</span>}</span>
                <span className="small muted">{o.about}</span>
              </div>
            ))}
          </div>
        </section>
      ))}

      <FileGroups data={data} fileIds={fileIds} sections={['DATABASE']} title="Database files" />
    </div>
  );
}

export function AiSection({ data, fileIds }: { data: I; fileIds: Map<string, string> }) {
  if (data.ai.length === 0) {
    return (
      <div className="card empty-ai">
        <Bot size={22} />
        <div>
          <h3>No AI model is called in this project</h3>
          <p className="small muted">When a project uses OpenAI, Claude, Gemini, Spring AI, LangChain, the Vercel AI SDK or Ollama, this tab shows which files call it and how: chat, streaming or embeddings.</p>
        </div>
      </div>
    );
  }
  return (
    <div className="stack-lg">
      <div className="u-rows card">
        {data.ai.map((a) => (
          <div key={a.file} className="u-row">
            <span className="strong"><Sparkles size={14} color="var(--accent)" /> {a.provider}</span>
            <span className="small">{fileLink(fileIds, a.file)} <span className="muted">- {a.how}</span></span>
          </div>
        ))}
      </div>
      <p className="small muted">The API key for these calls must live in a server-side environment variable. If a key reaches the browser, anyone can copy it and spend your credit.</p>
      <FileGroups data={data} fileIds={fileIds} sections={['AI']} title="Files that use AI" />
    </div>
  );
}

export function FrontendSection({ data, fileIds }: { data: I; fileIds: Map<string, string> }) {
  const calls = data.apiCalls;
  return (
    <div className="stack-lg">
      {calls.length > 0 && (
        <section>
          <SectionHead icon={<ArrowRight size={17} />} title="How the frontend talks to the backend" sub="Each call from a page or component, and the backend file that answers it." />
          <div className="u-table-wrap">
            <table className="u-table">
              <thead><tr><th>From</th><th>Call</th><th>Answered by</th></tr></thead>
              <tbody>
                {calls.map((c, i) => (
                  <tr key={i}>
                    <td className="small">{fileLink(fileIds, c.file)}</td>
                    <td><span className={clsx('method', `m-${c.method.toLowerCase()}`)}>{c.method}</span> <span className="mono small">{c.url}</span></td>
                    <td className="small">{c.endpointFile ? fileLink(fileIds, c.endpointFile) : c.method === 'TABLE' || c.method === 'RPC' ? <span className="muted">the database directly (Supabase)</span> : <span className="subtle">not found in this upload</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      <FileGroups data={data} fileIds={fileIds} sections={['FRONTEND']} title="Frontend files" />
    </div>
  );
}

function FileGroups({ data, fileIds, sections, title }: { data: I; fileIds: Map<string, string>; sections: InsightSection[]; title: string }) {
  const files = data.files.filter((f) => sections.includes(f.section));
  if (files.length === 0) return null;
  const groups = new Map<string, I['files']>();
  files.forEach((f) => groups.set(f.layer, [...(groups.get(f.layer) ?? []), f]));
  return (
    <section>
      <SectionHead title={title} />
      <div className="stack">
        {[...groups.entries()].map(([layer, list], i) => (
          <div key={layer} className="file-group">
            <div className="fg-head"><span className="step-num">{i + 1}</span><strong>{layer}</strong><span className="tiny subtle">{list.length} file{list.length === 1 ? '' : 's'}</span></div>
            {list.map((f) => (
              <Link key={f.id} to={`/playground/f/${fileIds.get(f.path) ?? f.id}`} className="fg-row">
                <span className="mono fg-path">{f.path}</span>
                <span className="fg-sum">{f.summary}</span>
                {f.uses.length > 0 && <span className="tiny subtle nowrap">uses {f.uses.length}</span>}
              </Link>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}

function Panel({ icon, title, tag, children }: { icon?: ReactNode; title: string; tag?: string; children: ReactNode }) {
  return (
    <div className="card u-panel">
      <div className="u-panel-head">{icon}<span className="card-title">{title}</span>{tag && <span className="badge">{tag}</span>}</div>
      {children}
    </div>
  );
}

function SectionHead({ icon, title, sub }: { icon?: ReactNode; title: string; sub?: string }) {
  return (
    <div className="u-section-head">
      <h2>{icon}{title}</h2>
      {sub && <p className="small muted">{sub}</p>}
    </div>
  );
}

function Check({ ok, text }: { ok: boolean; text: string }) {
  return <div className={clsx('u-check', ok ? 'ok' : 'bad')}>{ok ? <CheckCircle2 size={15} /> : <AlertTriangle size={15} />}<span>{text}</span></div>;
}
