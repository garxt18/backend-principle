import { useMutation, useQuery } from '@tanstack/react-query';
import { LogOut, Moon, Sun } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Avatar, AvatarWindow } from '../components/site/Avatar';
import { Button, Chips, ErrorState, Field, PasswordInput, Skeleton } from '../components/ui';
import { api, ApiError } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useTheme, type Theme } from '../lib/theme';
import { useToast } from '../lib/toast';
import type { ActivityEvent, User } from '../lib/types';
import { EventList } from './AdminActivity';

export default function Settings() {
  const { user, setUser, signOut } = useAuth();
  const { theme, setTheme } = useTheme();
  const toast = useToast();
  const [name, setName] = useState(user!.displayName);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [picture, setPicture] = useState(false);
  const linked = [user!.googleLinked && 'Google', user!.githubLinked && 'GitHub'].filter(Boolean).join(' and ');

  const profile = useMutation({
    mutationFn: () => api<User>('/api/me', { method: 'PATCH', body: { displayName: name } }),
    onSuccess: (u) => { setUser(u); toast('Profile saved'); },
    onError: (e) => toast(e.message, 'error'),
  });
  const password = useMutation({
    mutationFn: () => api('/api/me/password', { method: 'PUT', body: { currentPassword: user!.hasPassword ? current : null, newPassword: next } }),
    onSuccess: () => {
      const firstPassword = !user!.hasPassword;
      setCurrent('');
      setNext('');
      setUser({ ...user!, hasPassword: true });
      toast(firstPassword ? 'Password set. You can now also log in with your email.' : 'Password changed. Other devices were logged out.');
    },
    onError: (e) => toast(e.message, 'error'),
  });

  return (
    <div className="container page" style={{ maxWidth: 760 }}>
      <div className="page-header">
        <div className="row" style={{ gap: 18, flexWrap: 'nowrap', minWidth: 0 }}>
          <button type="button" className="face-button" aria-label="Change your picture" onClick={() => setPicture(true)}><Avatar user={user} /></button>
          <div style={{ minWidth: 0 }}>
            <h1>Settings</h1>
            <p className="truncate">{user!.email}</p>
          </div>
        </div>
        <Button onClick={() => signOut().catch((e: Error) => toast(`You are still logged in. ${e.message}`, 'error'))}><LogOut size={15} /> Log out</Button>
      </div>
      {picture && <AvatarWindow onClose={() => setPicture(false)} />}
      <div className="stack-lg">
        <div className="card row-between">
          <span className="card-title">Theme</span>
          <Chips<Theme> label="Theme" value={theme} onChange={(t) => setTheme(t, document.activeElement)} options={[
            { value: 'dark', label: <span className="row" style={{ gap: 6 }}><Moon size={14} /> Black</span> },
            { value: 'light', label: <span className="row" style={{ gap: 6 }}><Sun size={14} /> White</span> },
          ]} />
        </div>
        <form className="card stack" onSubmit={(e: FormEvent) => { e.preventDefault(); profile.mutate(); }}>
          <span className="card-title">Profile</span>
          <Field label="Your name"><input className="input" value={name} minLength={2} maxLength={80} onChange={(e) => setName(e.target.value)} required /></Field>
          <div><Button type="submit" variant="primary" loading={profile.isPending}>Save</Button></div>
        </form>
        <form className="card stack" onSubmit={(e: FormEvent) => { e.preventDefault(); password.mutate(); }}>
          <span className="card-title">{user!.hasPassword ? 'Change password' : 'Set a password'}</span>
          {linked && (
            <p className="small muted" style={{ marginTop: -4 }}>
              {user!.hasPassword ? `Linked to ${linked}. You can use that or your password.` : `You sign in with ${linked}. Set a password if you also want to log in with your email.`}
            </p>
          )}
          <div className="grid grid-2">
            {user!.hasPassword && <Field label="Current password"><PasswordInput autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} required /></Field>}
            <Field label="New password" hint="8 to 72 characters" error={password.error instanceof ApiError ? password.error.fieldErrors.newPassword : undefined}><PasswordInput autoComplete="new-password" minLength={8} maxLength={72} value={next} onChange={(e) => setNext(e.target.value)} required /></Field>
          </div>
          <div><Button type="submit" loading={password.isPending}>{user!.hasPassword ? 'Change password' : 'Set password'}</Button></div>
        </form>
        <MyActivity />
      </div>
    </div>
  );
}

/** Honest about what is stored: everybody can read exactly what the admin sees about them. */
function MyActivity() {
  const [open, setOpen] = useState(false);
  const events = useQuery({ queryKey: ['me', 'activity'], queryFn: () => api<ActivityEvent[]>('/api/activity'), enabled: open });
  return (
    <section className="card stack">
      <span className="card-title">Your activity</span>
      <p className="muted small">The site remembers which pages you open and when you finish a to-do, so the admin can see how the site is used. Your notes, your code, your project names and the text of your to-dos are never part of it. Page visits are deleted after 90 days.</p>
      {open ? events.isPending ? <Skeleton height={90} /> : events.error ? <ErrorState error={events.error} /> : <EventList events={events.data} /> : <div><Button onClick={() => setOpen(true)}>Show what is stored</Button></div>}
    </section>
  );
}
