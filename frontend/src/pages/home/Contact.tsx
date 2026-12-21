import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowUpRight, Check, Globe, Inbox, Mail, PencilLine } from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { siGithub } from 'simple-icons';
import { Brand } from '../../components/site/Brand';
import { drop, Ripples } from '../../components/site/Ripples';
import { Window } from '../../components/site/Window';
import { Button, Field } from '../../components/ui';
import { api, ApiError } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { plural } from '../../lib/format';
import { keys, useMessages } from '../../lib/queries';
import { useToast } from '../../lib/toast';
import type { ContactProfile } from '../../lib/types';

/** Who made this, and a way to write to them. The admin fills in the details right here. */
export function Contact() {
  const { user } = useAuth();
  const admin = user?.role === 'ADMIN';
  const profile = useQuery({ queryKey: keys.contact, queryFn: () => api<ContactProfile>('/api/contact'), staleTime: 300_000 });
  const [editing, setEditing] = useState(false);
  const p = profile.data;
  const filled = !!p && Object.values(p).some(Boolean);
  return (
    <section id="contact" className="contact">
      <Ripples />
      <div className="container contact-inner">
        <div className="contact-text">
          <h2 className="serif">Get in touch</h2>
          {p?.name && <p className="contact-name"><b>{p.name}</b>{p.headline && <span>{p.headline}</span>}</p>}
          <p className="contact-about">{p?.about ?? 'Found a mistake, missing something, or want to work together? Write a message.'}</p>
          {p && (
            <ul className="contact-links">
              {p.email && <Out href={`mailto:${p.email}`} icon={<Mail size={18} />}>{p.email}</Out>}
              {p.github && <Out href={p.github} icon={<Brand icon={siGithub} size={18} />}>GitHub</Out>}
              {p.linkedin && <Out href={p.linkedin} icon={<b className="in-mark" aria-hidden="true">in</b>}>LinkedIn</Out>}
              {p.website && <Out href={p.website} icon={<Globe size={18} />}>{p.website.replace(/^https?:\/\/(www\.)?|\/$/g, '')}</Out>}
            </ul>
          )}
          {admin && p && (
            <div className={filled ? 'row contact-admin' : 'contact-admin contact-empty'}>
              {!filled && <p>Only you see this box. Add your name, a few words about you and your links, and everybody sees them here.</p>}
              <Button variant={filled ? 'glossy' : 'primary'} onClick={() => setEditing(true)}><PencilLine size={15} /> {filled ? 'Edit your details' : 'Add your details'}</Button>
              {filled && <InboxLink />}
            </div>
          )}
        </div>
        <Write key={user?.id ?? 'visitor'} />
      </div>
      {editing && p && <Details p={p} onClose={() => setEditing(false)} />}
    </section>
  );
}

function Out({ href, icon, children }: { href: string; icon: ReactNode; children: ReactNode }) {
  const web = href.startsWith('http');
  return <li><a href={href} target={web ? '_blank' : undefined} rel={web ? 'noopener noreferrer' : undefined}>{icon}<span className="truncate">{children}</span><ArrowUpRight size={16} /></a></li>;
}

function InboxLink() {
  const fresh = useMessages().data?.filter((m) => !m.read).length ?? 0;
  return <Link to="/admin#messages" className="btn btn-glossy"><Inbox size={15} /> {fresh ? plural(fresh, 'new message') : 'Messages'}</Link>;
}

function Write() {
  const { user } = useAuth();
  const [form, setForm] = useState({ name: user?.displayName ?? '', email: user?.email ?? '', message: '', company: '' });
  const send = useMutation({ mutationFn: () => api('/api/contact/messages', { method: 'POST', body: form }), onSuccess: () => { drop(1); } });
  const errors = send.error instanceof ApiError ? send.error.fieldErrors : {};
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => { setForm({ ...form, [key]: e.target.value }); drop(0.45); };
  const submit = (e: FormEvent) => { e.preventDefault(); send.mutate(); };

  if (send.isSuccess) {
    return (
      <div className="contact-form contact-sent" role="status">
        <span><Check size={26} /></span>
        <h3 className="serif">Message sent</h3>
        <p className="muted">Thank you. The answer comes to {form.email}.</p>
        <Button variant="glossy" onClick={() => { setForm({ ...form, message: '' }); send.reset(); }}>Write another</Button>
      </div>
    );
  }
  return (
    <form className="contact-form" onSubmit={submit}>
      <div className="contact-two">
        <Field label="Your name" error={errors.name}><input className="input" required maxLength={80} autoComplete="name" value={form.name} onChange={set('name')} /></Field>
        <Field label="Your email" error={errors.email}><input className="input" type="email" required maxLength={254} autoComplete="email" value={form.email} onChange={set('email')} /></Field>
      </div>
      <Field label="Message" error={errors.message}><textarea className="textarea" required maxLength={4000} rows={6} value={form.message} onChange={set('message')} /></Field>
      {/* Not for people: robots fill in every box, and the server drops what has text in this one. */}
      <input className="contact-trap" name="company" tabIndex={-1} autoComplete="off" aria-hidden="true" value={form.company} onChange={set('company')} />
      {send.error && !Object.keys(errors).length && <div className="alert alert-danger" role="alert">{send.error.message}</div>}
      <Button type="submit" variant="primary" size="lg" loading={send.isPending}>Send message</Button>
    </form>
  );
}

function Details({ p, onClose }: { p: ContactProfile; onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [form, setForm] = useState(() => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, v ?? ''])) as Record<keyof ContactProfile, string>);
  const save = useMutation({
    mutationFn: () => api<ContactProfile>('/api/admin/contact', { method: 'PUT', body: form }),
    onSuccess: (next) => { qc.setQueryData(keys.contact, next); toast('Your details are on the page'); onClose(); },
  });
  const errors = save.error instanceof ApiError ? save.error.fieldErrors : {};
  const input = (key: keyof ContactProfile, maxLength: number, more: { type?: string; placeholder?: string } = {}) =>
    <input className="input" maxLength={maxLength} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} {...more} />;
  return (
    <Window title="Your details" onClose={onClose} wide>
      <form className="stack" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <p className="muted">Everybody who opens the site can read this. Leave a box empty to leave it out.</p>
        <div className="contact-two">
          <Field label="Name" error={errors.name}>{input('name', 80)}</Field>
          <Field label="What you do" error={errors.headline}>{input('headline', 120, { placeholder: 'Backend developer' })}</Field>
        </div>
        <Field label="About you" error={errors.about}><textarea className="textarea" rows={4} maxLength={1000} value={form.about} onChange={(e) => setForm({ ...form, about: e.target.value })} /></Field>
        <div className="contact-two">
          <Field label="Email" error={errors.email}>{input('email', 254, { type: 'email' })}</Field>
          <Field label="GitHub" error={errors.github}>{input('github', 300, { type: 'url', placeholder: 'https://github.com/…' })}</Field>
          <Field label="LinkedIn" error={errors.linkedin}>{input('linkedin', 300, { type: 'url', placeholder: 'https://linkedin.com/in/…' })}</Field>
          <Field label="Website" error={errors.website}>{input('website', 300, { type: 'url', placeholder: 'https://…' })}</Field>
        </div>
        {save.error && !Object.keys(errors).length && <div className="alert alert-danger" role="alert">{save.error.message}</div>}
        <Button type="submit" variant="primary" size="lg" loading={save.isPending}>Save</Button>
      </form>
    </Window>
  );
}
