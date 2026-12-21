import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Reply, Search, Trash2 } from 'lucide-react';
import { useDeferredValue, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Button, ConfirmDialog, ErrorState, PageSkeleton } from '../components/ui';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { formatDate, plural } from '../lib/format';
import { keys, useMessages } from '../lib/queries';
import { useToast } from '../lib/toast';
import { AdminActivity } from './AdminActivity';
import type { AdminStats, ContactMessage, Page, Role, User } from '../lib/types';

export default function Admin() {
  const stats = useQuery({ queryKey: ['admin', 'stats'], queryFn: () => api<AdminStats>('/api/admin/stats') });
  if (stats.isPending) return <div className="container"><PageSkeleton /></div>;
  if (stats.error && !stats.data) return <div className="container page"><ErrorState error={stats.error} /></div>;
  const s = stats.data!;
  return (
    <div className="container page">
      <div className="page-header">
        <div>
          <h1>Admin</h1>
          <p>Who uses the site, and what they open.</p>
        </div>
      </div>
      <div className="grid grid-3 stagger">
        <div className="card stat-card"><span className="stat-label">Users</span><span className="stat-value">{s.users}</span></div>
        <div className="card stat-card"><span className="stat-label">Active last 7 days</span><span className="stat-value">{s.activeLearnersLast7Days}</span></div>
        <div className="card stat-card"><span className="stat-label">Projects</span><span className="stat-value">{s.labProjects}</span></div>
      </div>
      <Messages />
      <AdminActivity />
      <Users />
    </div>
  );
}

/** What visitors wrote through "Get in touch" on the home page. */
function Messages() {
  const qc = useQueryClient();
  const toast = useToast();
  const { hash } = useLocation();
  const messages = useMessages();
  const [gone, setGone] = useState<ContactMessage | null>(null);
  const ready = !!messages.data;
  useEffect(() => { if (ready && hash === '#messages') document.getElementById('messages')?.scrollIntoView(); }, [ready, hash]);
  const change = useMutation({
    mutationFn: (v: { id: number; read?: boolean }) =>
      v.read === undefined ? api(`/api/admin/messages/${v.id}`, { method: 'DELETE' }) : api(`/api/admin/messages/${v.id}/read`, { method: 'PUT', body: { read: v.read } }),
    onSettled: () => qc.invalidateQueries({ queryKey: keys.messages }),
    onError: (e) => toast(e.message, 'error'),
  });
  const list = messages.data ?? [];
  const fresh = list.filter((m) => !m.read).length;
  return (
    <div id="messages" className="card" style={{ marginTop: 16 }}>
      <div className="card-head"><span className="card-title">Messages</span>{fresh > 0 && <span className="badge">{fresh} new</span>}</div>
      {messages.error && !messages.data && <ErrorState error={messages.error} />}
      {ready && !list.length && <p className="muted">Nobody has written yet. Messages from the contact form on the home page arrive here.</p>}
      <ul className="inbox">
        {list.map((m) => (
          <li key={m.id} className={m.read ? '' : 'new'}>
            <div className="row-between"><span><b>{m.name}</b> <span className="muted">{m.email}</span></span><time className="small subtle" dateTime={m.createdAt}>{formatDate(m.createdAt, { hour: '2-digit', minute: '2-digit' })}</time></div>
            <p>{m.message}</p>
            <div className="row">
              <a className="btn btn-sm" href={`mailto:${m.email}?subject=${encodeURIComponent('Your message on Backend Playground')}`} onClick={() => { if (!m.read) change.mutate({ id: m.id, read: true }); }}><Reply size={14} /> Reply</a>
              <Button size="sm" variant="ghost" onClick={() => change.mutate({ id: m.id, read: !m.read })}>{m.read ? 'Mark as new' : 'Mark as read'}</Button>
              <Button size="sm" variant="ghost" aria-label={`Delete the message from ${m.name}`} onClick={() => setGone(m)}><Trash2 size={14} /></Button>
            </div>
          </li>
        ))}
      </ul>
      {gone && <ConfirmDialog title="Delete message" danger confirmLabel="Delete" body={<>The message from {gone.name} is deleted for good.</>} onClose={() => setGone(null)} onConfirm={() => { change.mutate({ id: gone.id }); setGone(null); }} />}
    </div>
  );
}

function Users() {
  const { user: me } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();
  const [q, setQ] = useState('');
  const query = useDeferredValue(q);
  const users = useQuery({ queryKey: ['admin', 'users', query], queryFn: () => api<Page<User>>(`/api/admin/users?size=50&q=${encodeURIComponent(query)}`) });
  const patch = useMutation({
    mutationFn: (v: { id: string; enabled?: boolean; role?: Role }) => api(`/api/admin/users/${v.id}`, { method: 'PATCH', body: v }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin', 'users'] }); toast('User updated'); },
    onError: (e) => toast(e.message, 'error'),
  });
  return (
    <div className="card" style={{ marginTop: 16 }}>
      <div className="card-head">
        <span className="card-title">Users</span>
        <div className="input-with-icon" style={{ width: 'min(260px, 100%)' }}><Search size={15} /><input className="input" placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search users" /></div>
      </div>
      <div className="table-scroll">
        <table className="sheet">
          <thead><tr><th>Name</th><th>Email</th><th>Role</th><th className="hide-sm">Joined</th><th>Enabled</th></tr></thead>
          <tbody>
            {users.data?.items.map((u) => (
              <tr key={u.id}>
                <td>{u.displayName}</td>
                <td className="small muted">{u.email}</td>
                <td>
                  <select className="select status-pill" value={u.role} disabled={u.id === me?.id} onChange={(e) => patch.mutate({ id: u.id, role: e.target.value as Role })} aria-label={`Role of ${u.displayName}`}>
                    <option value="USER">User</option><option value="ADMIN">Admin</option>
                  </select>
                </td>
                <td className="small subtle hide-sm">{formatDate(u.createdAt, { year: 'numeric' })}</td>
                <td><input type="checkbox" checked={u.enabled} disabled={u.id === me?.id} onChange={(e) => patch.mutate({ id: u.id, enabled: e.target.checked })} aria-label={`${u.displayName} can log in`} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {users.error && <ErrorState error={users.error} />}
      {users.data && <p className="tiny subtle" style={{ marginTop: 10 }}>{plural(users.data.totalItems, 'user')}</p>}
    </div>
  );
}
