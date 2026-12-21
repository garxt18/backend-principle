import { clsx } from 'clsx';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Chips } from '../../../components/ui';
import { diagnose } from '../../../lib/errorDoctor';
import { plural } from '../../../lib/format';
import type { Story } from '../../../lib/types';
import { STAGE_ICON } from './Story';

/** Every technology of the project: what it is, its job here, and life without it. */
export function Technologies({ story, onStage }: { story: Story; onStage: (id: string) => void }) {
  const categories = [...new Set(story.technologies.map((t) => t.category))];
  const [category, setCategory] = useState('All');
  const stages = new Map([...story.stages, ...story.helpers].map((s) => [s.id, s.nickname]));
  const list = story.technologies.filter((t) => category === 'All' || t.category === category);
  if (!story.technologies.length) return <div className="card muted">No known technologies were found in this project.</div>;
  return (
    <div className="stack-lg">
      <Chips label="Kind of technology" value={category} onChange={setCategory} options={['All', ...categories].map((c) => ({ value: c, label: c }))} />
      <div className="tech-grid" key={category}>
        {list.map((t, i) => (
          <article key={t.name} className="tech" style={{ animationDelay: `${Math.min(i, 12) * 35}ms` }}>
            <header><h3>{t.name}</h3><span className="badge">{t.category}</span></header>
            <p className="tech-what">{t.what}</p>
            <dl><dt>Its job here</dt><dd>{t.job}</dd><dt>Without it</dt><dd>{t.without}</dd></dl>
            <footer>
              <span className="tiny subtle">{t.evidence}</span>
              {t.stage && stages.has(t.stage) && <button type="button" className="link" onClick={() => onStage(t.stage!)}>Works in: {stages.get(t.stage)}</button>}
            </footer>
          </article>
        ))}
      </div>
    </div>
  );
}

/** Paste an error and see which file and line to open; below it, the usual symptoms and where they come from. */
export function FixIt({ story, fileIds, onStage }: { story: Story; fileIds: Map<string, string>; onStage: (id: string) => void }) {
  const [text, setText] = useState('');
  const files = useMemo(() => [...fileIds.keys()], [fileIds]);
  const report = useMemo(() => (text.trim() ? diagnose(text, files) : null), [text, files]);
  const nothing = report && !report.places.length && !report.diagnoses.length;
  const stages = new Map([...story.stages, ...story.helpers].map((s) => [s.id, s]));
  return (
    <div className="stack-lg">
      <section className="doctor">
        <div>
          <h2>Paste your error here</h2>
          <p className="muted">The whole text, also the long part below it. It is read in your browser and not sent anywhere.</p>
          <textarea className="textarea mono" rows={9} spellCheck={false} aria-label="Error text" value={text} onChange={(e) => setText(e.target.value)}
            placeholder={'java.lang.NullPointerException: Cannot invoke "Task.getId()" because "task" is null\n    at com.example.TaskService.complete(TaskService.java:42)'} />
        </div>
        <div className="doctor-report" aria-live="polite">
          {!report && <p className="muted">You will see here which file to open first, and what the message means in plain words.</p>}
          {nothing && <p>No file of this project and no message I know is in this text. Copy more of it, or look for the symptom below.</p>}
          {report && report.places.length > 0 && (
            <>
              <h3>Open this first</h3>
              <ol className="places">
                {report.places.map((p, i) => {
                  const id = fileIds.get(p.path);
                  return <li key={`${p.path}${p.line}`} className={clsx(i === 0 && 'first')}><Link to={`/playground/s/${id}${p.line ? `?line=${p.line}` : ''}`}><code>{p.path.split('/').pop()}</code>{p.line && <b>line {p.line}</b>}</Link></li>;
                })}
              </ol>
            </>
          )}
          {report?.diagnoses.map((d) => (
            <div key={d.title} className="diagnosis"><h3>{d.title}</h3><p>{d.meaning}</p><ol>{d.steps.map((s) => <li key={s}>{s}</li>)}</ol></div>
          ))}
          {report && report.causes.length > 0 && <details><summary className="small">The lines that matter in your text ({plural(report.causes.length, 'line')})</summary>{report.causes.map((c) => <code key={c} className="cause">{c}</code>)}</details>}
        </div>
      </section>
      {story.fixes.length > 0 && (
        <section>
          <h2 style={{ marginBottom: 12 }}>Or start with what you see</h2>
          <div className="fixes">
            {story.fixes.map((f) => (
              <details key={f.symptom} className="fix">
                <summary><strong>{f.symptom}</strong><span>{f.meaning}</span></summary>
                <ol>{f.steps.map((s) => <li key={s}>{s}</li>)}</ol>
                <div className="fix-look"><span className="small muted">Look here, in this order:</span>
                  {f.look.map((id) => {
                    const s = stages.get(id);
                    const Icon = STAGE_ICON[id];
                    return s && <button key={id} type="button" className="chip" onClick={() => onStage(id)}>{Icon && <Icon size={14} />} {s.nickname}</button>;
                  })}
                </div>
              </details>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
