import { useQueryClient } from '@tanstack/react-query';
import { clsx } from 'clsx';
import { Cat, CloudRain, FileCode2, Folder, House, ListPlus, LogIn, LogOut, Mail, Moon, Play, Plus, Search, Settings, Shield, Sun } from 'lucide-react';
import { useDeferredValue, useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { search as searchQuestions } from '../../dryrun/sheet';
import { useAuth } from '../../lib/auth';
import { useTodoActions } from '../../lib/planner';
import { keys, useProjects } from '../../lib/queries';
import { toggleSound, useSound } from '../../lib/sound';
import { useTheme } from '../../lib/theme';
import { useToast } from '../../lib/toast';
import type { LabProjectDetail } from '../../lib/types';
import { ui } from '../../lib/ui';
import { togglePet, usePet } from './Pointer';

interface Item { id: string; group: string; label: string; note?: string; icon: ReactNode; run: () => void }

const matches = (text: string, words: string[]) => {
  const t = text.toLowerCase();
  return words.every((w) => t.includes(w));
};

/** One box for everything: jump to a project, a file or a question, add a to-do, change a setting. Ctrl K opens it. */
export default function CommandBar() {
  const { status, user, signOut } = useAuth();
  const authed = status === 'authenticated' && !!user;
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const { theme, toggle } = useTheme();
  const sound = useSound();
  const pet = usePet();
  const { add } = useTodoActions();
  const projects = useProjects(authed);
  const qc = useQueryClient();
  const dialog = useRef<HTMLDialogElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [text, setText] = useState('');
  const [at, setAt] = useState(0);
  const q = useDeferredValue(text.trim());

  useEffect(() => {
    const d = dialog.current!;
    d.showModal();
    return () => d.close();
  }, []);

  /** The project that is open right now, also from inside one of its files. */
  const here = useMemo(() => {
    const id = /^\/playground\/p\/([0-9a-f-]{36})/.exec(location.pathname)?.[1];
    if (id) return qc.getQueryData<LabProjectDetail>(keys.labProject(id));
    const file = /^\/playground\/[fs]\/([0-9a-f-]{36})/.exec(location.pathname)?.[1];
    return file ? qc.getQueriesData<LabProjectDetail>({ queryKey: ['lab', 'project'] }).map(([, d]) => d).find((d) => d?.files.some((f) => f.id === file)) : undefined;
  }, [location.pathname, qc]);

  const items = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    const go = (to: string) => () => navigate(to);
    const all: Item[] = [];
    const put = (group: string, id: string, label: string, icon: ReactNode, run: () => void, note?: string, also = '') => {
      if (matches(`${label} ${note ?? ''} ${also}`, words)) all.push({ id, group, label, icon, run, note });
    };
    if (here && words.length) {
      here.files.filter((f) => matches(f.path, words)).slice(0, 6)
        .forEach((f) => all.push({ id: f.id, group: `Files in ${here.project.name}`, label: f.path.split('/').pop()!, note: f.path, icon: <FileCode2 />, run: go(`/playground/s/${f.id}`) }));
      all.push({ id: 'in-project', group: `Files in ${here.project.name}`, label: `Search the code for “${q}”`, icon: <Search />, run: go(`/playground/p/${here.project.id}?tab=search&q=${encodeURIComponent(q)}`) });
    }
    (projects.data ?? []).filter((p) => matches(`${p.name} ${p.stackLabel}`, words)).slice(0, words.length ? 6 : 4)
      .forEach((p) => all.push({ id: p.id, group: 'Projects', label: p.name, note: p.stackLabel, icon: <Folder />, run: go(`/playground/p/${p.id}`) }));
    if (words.length) {
      searchQuestions(q).slice(0, 6).forEach((x) => all.push({ id: x.slug, group: 'Dry Run', label: x.title, note: x.number ? `LeetCode ${x.number}` : x.sub, icon: <Play />, run: go(`/dry-run/${x.slug}`) }));
    }
    if (authed) put('Do', 'import', 'Import a project', <Plus />, () => ui.openImport(), undefined, 'upload zip github new');
    put('Go to', 'home', 'Home', <House />, go('/'));
    if (authed) put('Go to', 'todo', 'To-do list', <ListPlus />, go('/#todo'), undefined, 'tasks');
    put('Go to', 'dry', 'Dry Run', <Play />, go('/dry-run'), undefined, 'algorithms leetcode dsa');
    put('Go to', 'contact', 'Contact', <Mail />, go('/#contact'), undefined, 'message email about');
    put('Do', 'theme', theme === 'dark' ? 'Switch to white' : 'Switch to black', theme === 'dark' ? <Sun /> : <Moon />, () => toggle(), undefined, 'theme dark light');
    put('Do', 'sound', sound ? 'Stop the rain' : 'Play rain to focus', <CloudRain />, toggleSound, undefined, 'sound music noise');
    put('Do', 'cat', pet ? 'Send the cat away' : 'Call the cat', <Cat />, togglePet, undefined, 'pet');
    if (authed) {
      put('Go to', 'settings', 'Settings', <Settings />, go('/settings'), undefined, 'account password profile name');
      if (user.role === 'ADMIN') put('Go to', 'admin', 'Admin', <Shield />, go('/admin'));
      put('Do', 'logout', 'Log out', <LogOut />, () => { signOut().catch((e: Error) => toast(e.message, 'error')); });
      if (words.length) all.push({ id: 'todo-new', group: 'Do', label: `Add to-do: ${q}`, icon: <ListPlus />, run: () => add.mutate(q.slice(0, 200), { onSuccess: () => toast('Added to your list'), onError: (e) => toast(e.message, 'error') }) });
    } else {
      put('Go to', 'login', 'Log in or sign up', <LogIn />, go('/login'), undefined, 'account register');
    }
    const order = [...new Set(all.map((i) => i.group))];
    return all.sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group));
  }, [q, here, projects.data, authed, user, theme, sound, pet, navigate, toggle, signOut, toast, add]);

  useEffect(() => setAt(0), [q]);
  const now = Math.min(at, items.length - 1);
  useEffect(() => { list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }); }, [now]);

  const run = (item: Item | undefined) => {
    if (!item) return;
    ui.closeCommand();
    item.run();
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setAt((now + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % Math.max(1, items.length));
    } else if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
      e.preventDefault();
      run(items[now]);
    }
  };

  return (
    <dialog ref={dialog} className="command" aria-label="Search and commands" onCancel={(e) => { e.preventDefault(); ui.closeCommand(); }} onMouseDown={(e) => e.target === e.currentTarget && ui.closeCommand()}>
      <div className="command-box">
        <div className="command-input">
          <Search size={20} />
          <input autoFocus role="combobox" aria-expanded="true" aria-controls="command-list" aria-activedescendant={items[now] ? `command-${items[now].id}` : undefined} aria-label="Search projects, files, questions and commands"
            value={text} maxLength={200} onChange={(e) => setText(e.target.value)} onKeyDown={onKey} placeholder={here ? `Search ${here.project.name}, or anything else` : 'Search, or type something to do'} spellCheck={false} />
          <span className="kbd">esc</span>
        </div>
        <div ref={list} id="command-list" role="listbox" aria-label="Results" className="command-list">
          {items.map((item, i) => (
            <div key={`${item.group}${item.id}`} role="presentation">
              {item.group !== items[i - 1]?.group && <div className="command-group" role="presentation">{item.group}</div>}
              <div id={`command-${item.id}`} role="option" aria-selected={i === now} className={clsx('command-item', i === now && 'on')} onPointerMove={() => i !== now && setAt(i)} onClick={() => run(item)}>
                {item.icon}<span className="truncate">{item.label}</span>{item.note && <small className="truncate">{item.note}</small>}
              </div>
            </div>
          ))}
          {!items.length && <p className="command-none">Nothing matches “{q}”.</p>}
        </div>
      </div>
    </dialog>
  );
}
