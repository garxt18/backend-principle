import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Button, ErrorState, Skeleton } from '../components/ui';
import { api } from '../lib/api';
import { formatDate, plural } from '../lib/format';
import type { ActivityDashboard, ActivityEvent } from '../lib/types';

const ZONE = encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone);
const when = (iso: string) => new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

/** Who is active, which parts of the site they use, and how much each person does. */
export function AdminActivity() {
  const board = useQuery({ queryKey: ['admin', 'activity'], queryFn: () => api<ActivityDashboard>(`/api/admin/activity?tz=${ZONE}`), refetchInterval: 60_000 });
  const [person, setPerson] = useState<{ id: string; name: string } | null>(null);
  if (board.isPending) return <Skeleton height={260} style={{ marginTop: 16 }} />;
  if (!board.data) return <ErrorState error={board.error} />;
  const { activePerDay, sections, people } = board.data;
  const most = Math.max(1, ...activePerDay.map((d) => d.people));
  const top = Math.max(1, ...sections.map((s) => s.visits));
  return (
    <>
      <div className="grid grid-2" style={{ marginTop: 16 }}>
        <section className="card">
          <h2 className="card-title">Active people per day</h2>
          <p className="small muted">Last 14 days</p>
          <div className="cols">
            {activePerDay.map((d, i) => (
              <div key={d.day} className="col" tabIndex={0} aria-label={`${formatDate(d.day)}: ${plural(d.people, 'active person').replace('persons', 'people')}`}>
                <span className="tip">{formatDate(d.day)}<b>{d.people} active</b></span>
                <span className="col-plot"><i style={{ height: `${(d.people / most) * 100}%` }} /></span>
                <small>{i % 3 === 1 ? formatDate(d.day) : ''}</small>
              </div>
            ))}
            <span className="cols-max">{most}</span>
          </div>
        </section>
        <section className="card">
          <h2 className="card-title">What they open</h2>
          <p className="small muted">Page visits in the last 14 days</p>
          {sections.length === 0 ? <p className="muted" style={{ marginTop: 16 }}>No visits yet.</p> : (
            <ul className="bars">
              {sections.slice(0, 8).map((s) => (
                <li key={s.section} tabIndex={0}>
                  <span className="tip">{s.section}<b>{plural(s.visits, 'visit')} by {s.people === 1 ? '1 person' : `${s.people} people`}</b></span>
                  <span className="truncate">{s.section}</span><span className="bar-plot"><i style={{ width: `${(s.visits / top) * 100}%` }} /></span><b>{s.visits.toLocaleString()}</b>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      <section className="card" style={{ marginTop: 16 }}>
        <h2 className="card-title">People</h2>
        <p className="small muted" style={{ marginBottom: 6 }}>Most recently active first. Click a name to see what they did.</p>
        <div className="table-scroll">
          <table className="sheet">
            <thead><tr><th>Name</th><th>Last seen</th><th className="hide-sm">Where</th><th>Visits, 7 days</th><th className="hide-sm">Projects</th><th className="hide-sm">Tasks done</th></tr></thead>
            <tbody>
              {people.map((p) => (
                <tr key={p.id}>
                  <td><button type="button" className="link plain" aria-expanded={person?.id === p.id} onClick={() => setPerson(person?.id === p.id ? null : { id: p.id, name: p.displayName })}>{p.displayName}</button><div className="tiny subtle">{p.email}</div></td>
                  <td className="small">{p.lastSeen ? when(p.lastSeen) : <span className="subtle">not yet</span>}</td>
                  <td className="small muted hide-sm">{p.lastSection}</td>
                  <td className="num">{p.visitsLast7Days}</td><td className="num hide-sm">{p.projects}</td><td className="num hide-sm">{p.tasksDone}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      {person && <Timeline id={person.id} name={person.name} onClose={() => setPerson(null)} />}
    </>
  );
}

const VERB: Record<ActivityEvent['kind'], string> = { VISIT: 'Opened', TOPIC: '', IMPORT: 'Imported a project', TASK: 'Finished a to-do' };

export function eventText(e: ActivityEvent) {
  if (e.kind === 'TOPIC') return e.detail ?? 'Worked on a topic';
  if (e.kind === 'VISIT') return `${VERB.VISIT} ${e.section}${e.detail ? `: ${e.detail.replaceAll('-', ' ')}` : ''}`;
  return `${VERB[e.kind]}${e.detail ? ` (${e.detail})` : ''}`;
}

function Timeline({ id, name, onClose }: { id: string; name: string; onClose: () => void }) {
  const events = useQuery({ queryKey: ['admin', 'activity', id], queryFn: () => api<ActivityEvent[]>(`/api/admin/users/${id}/activity`) });
  return (
    <section className="card" style={{ marginTop: 16 }} ref={(el) => el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })}>
      <div className="card-head"><h2 className="card-title">What {name} did</h2><Button size="sm" variant="ghost" onClick={onClose}>Close</Button></div>
      {events.isPending ? <Skeleton height={120} /> : events.error ? <ErrorState error={events.error} /> : <EventList events={events.data} />}
    </section>
  );
}

export function EventList({ events }: { events: ActivityEvent[] }) {
  if (!events.length) return <p className="muted">Nothing yet.</p>;
  return <ul className="events">{events.map((e, i) => <li key={i} className={`e-${e.kind}`}><span>{eventText(e)}</span><time dateTime={e.at}>{when(e.at)}</time></li>)}</ul>;
}
