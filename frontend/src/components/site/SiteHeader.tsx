import { Link } from 'react-router-dom';
import { useAuth } from '../../lib/auth';
import { Avatar } from './Avatar';

/** The name of the site and who you are. It scrolls away; the dock stays. */
export function SiteHeader() {
  const { status, user } = useAuth();
  return (
    <header className="site-header container">
      <Link to="/" className="site-name">
        <svg viewBox="0 0 64 64" width="30" height="30" aria-hidden="true"><rect width="64" height="64" rx="16" fill="var(--text)" /><path d="M20 22l-9 10 9 10M44 22l9 10-9 10M36 16l-8 32" stroke="var(--bg)" strokeWidth="5" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
        Backend Playground
      </Link>
      <nav className="site-links" aria-label="Site">
        <Link to="/#projects">Projects</Link>
        <Link to="/dry-run">Dry Run</Link>
        <Link to="/#contact">Contact</Link>
      </nav>
      <div className="site-you">
        {status === 'authenticated' && <Link to="/settings" aria-label="Your settings" title={user!.displayName}><Avatar user={user} /></Link>}
        {status === 'anonymous' && <><Link className="btn btn-ghost" to="/login">Log in</Link><Link className="btn btn-primary" to="/signup">Sign up</Link></>}
      </div>
    </header>
  );
}
