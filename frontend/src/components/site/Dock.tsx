import { clsx } from 'clsx';
import { CircleUserRound, Folder, House, ListTodo, LogIn, LogOut, Moon, Play, Search, Settings, Shield, Sun, UserPlus } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../lib/auth';
import { useTheme } from '../../lib/theme';
import { useToast } from '../../lib/toast';
import { ui } from '../../lib/ui';

/** Pages where every pixel of the code counts: the dock waits below the edge until the mouse asks for it. */
export const QUIET = /^\/playground\/(f|s|c)\//;

/** Every way through the site, at the bottom of the screen. The keys grow under the mouse like on a Mac. */
export function Dock() {
  const { status, user, signOut } = useAuth();
  const { theme, toggle } = useTheme();
  const { pathname, hash } = useLocation();
  const toast = useToast();
  const bar = useRef<HTMLElement>(null);
  const [menu, setMenu] = useState(false);
  const authed = status === 'authenticated' && user;

  useEffect(() => setMenu(false), [pathname, hash]);
  useEffect(() => {
    if (!menu) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !bar.current?.contains(e.target as Node)) setMenu(false);
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
    };
  }, [menu]);

  const grow = (x: number | null) => {
    bar.current?.querySelectorAll<HTMLElement>('.dock-key').forEach((key) => {
      const r = key.getBoundingClientRect();
      const near = x === null ? 0 : Math.max(0, 1 - Math.abs(x - (r.left + r.width / 2)) / 110);
      key.style.setProperty('--grow', String(near * near * (3 - 2 * near)));
    });
  };
  const logOut = () => signOut().catch((e: Error) => toast(`You are still logged in. ${e.message}`, 'error'));
  const atHome = pathname === '/';

  return (
    <div className={clsx('dock-place', QUIET.test(pathname) && 'quiet')}>
      <nav ref={bar} className="dock" aria-label="Main" onPointerMove={(e) => e.pointerType === 'mouse' && grow(e.clientX)} onPointerLeave={() => grow(null)}>
        <Key label="Home" to="/" on={atHome && !hash}><House /></Key>
        <Key label="Projects" to="/#projects" on={pathname.startsWith('/playground') || hash === '#projects'}><Folder /></Key>
        <Key label="Dry Run" to="/dry-run" on={pathname.startsWith('/dry-run')}><Play /></Key>
        {authed && <Key label="To-do" to="/#todo" on={hash === '#todo'}><ListTodo /></Key>}
        <Key label="Search · Ctrl K" onClick={() => ui.openCommand()}><Search /></Key>
        <Key label={authed ? 'You' : 'Log in'} expanded={menu} on={/^\/(settings|admin|login|signup)/.test(pathname)} onClick={() => setMenu(!menu)}><CircleUserRound /></Key>
        <i className="dock-line" />
        <Key label={theme === 'dark' ? 'White theme' : 'Black theme'} onClick={(e) => toggle(e.currentTarget)}>{theme === 'dark' ? <Sun /> : <Moon />}</Key>
        {menu && (
          <div className="dock-menu">
            {authed ? (
              <>
                <div className="dropdown-head"><strong>{user.displayName}</strong><div className="small subtle truncate">{user.email}</div></div>
                <Link to="/settings" className="dropdown-item"><Settings size={16} /> Settings</Link>
                {user.role === 'ADMIN' && <Link to="/admin" className="dropdown-item"><Shield size={16} /> Admin</Link>}
                <button type="button" className="dropdown-item" onClick={logOut}><LogOut size={16} /> Log out</button>
              </>
            ) : (
              <>
                <Link to="/login" className="dropdown-item"><LogIn size={16} /> Log in</Link>
                <Link to="/signup" className="dropdown-item"><UserPlus size={16} /> Create an account</Link>
              </>
            )}
          </div>
        )}
      </nav>
    </div>
  );
}

function Key({ label, to, on, expanded, onClick, children }: { label: string; to?: string; on?: boolean; expanded?: boolean; onClick?: (e: React.MouseEvent<HTMLElement>) => void; children: ReactNode }) {
  const inside = <><span className="dock-tip" aria-hidden="true">{label}</span>{children}</>;
  const name = clsx('dock-key', on && 'on');
  return to
    ? <Link to={to} className={name} aria-label={label} aria-current={on ? 'page' : undefined}>{inside}</Link>
    : <button type="button" className={name} aria-label={label} aria-expanded={expanded} onClick={onClick}>{inside}</button>;
}

/** How far down the page you are: one thin line at the very top. */
export function ScrollLine() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let frame = 0;
    const show = () => {
      frame = 0;
      const all = document.documentElement.scrollHeight - window.innerHeight;
      if (ref.current) ref.current.style.transform = `scaleX(${all > 40 ? Math.min(1, window.scrollY / all) : 0})`;
    };
    const ask = () => { frame ||= requestAnimationFrame(show); };
    window.addEventListener('scroll', ask, { passive: true });
    window.addEventListener('resize', ask);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', ask);
      window.removeEventListener('resize', ask);
    };
  }, []);
  return <div ref={ref} className="scroll-line" aria-hidden="true" />;
}
