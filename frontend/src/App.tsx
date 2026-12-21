import { lazy, Suspense, useEffect, useRef } from 'react';
import { Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { ErrorBoundary, GuestOnly, RequireAuth } from './components/layout/Guards';
import { Dock, QUIET, ScrollLine } from './components/site/Dock';
import { Cursor, Pet, usePet } from './components/site/Pointer';
import { SiteHeader } from './components/site/SiteHeader';
import { PageSkeleton } from './components/ui';
import { api } from './lib/api';
import { useAuth } from './lib/auth';
import { ui, useOpen } from './lib/ui';

// Each page is its own chunk: the home page does not download the code editor.
const Home = lazy(() => import('./pages/home/Home'));
const AuthPage = lazy(() => import('./pages/AuthPage'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const ResetPassword = lazy(() => import('./pages/ResetPassword'));
const LabProject = lazy(() => import('./pages/playground/LabProject'));
const LabEditor = lazy(() => import('./pages/playground/LabEditor'));
const Study = lazy(() => import('./pages/playground/Study'));
const CompareProjects = lazy(() => import('./pages/playground/CompareProjects'));
const SharedProject = lazy(() => import('./pages/playground/SharedProject'));
const DryRunHome = lazy(() => import('./pages/dryrun/DryRunHome'));
const DryRunPlayer = lazy(() => import('./pages/dryrun/DryRunPlayer'));
const Settings = lazy(() => import('./pages/Settings'));
const Admin = lazy(() => import('./pages/Admin'));
const Privacy = lazy(() => import('./pages/Legal').then((m) => ({ default: m.Privacy })));
const Terms = lazy(() => import('./pages/Legal').then((m) => ({ default: m.Terms })));
const NotFound = lazy(() => import('./pages/NotFound'));
const CommandBar = lazy(() => import('./components/site/CommandBar'));
const ImportWindow = lazy(() => import('./components/site/ImportWindow'));

const TITLES: [RegExp, string][] = [
  [/^\/playground/, 'Playground'],
  [/^\/dry-run/, 'Dry Run'],
  [/^\/settings/, 'Settings'],
  [/^\/admin/, 'Admin'],
  [/^\/login/, 'Log in'],
  [/^\/signup/, 'Sign up'],
  [/^\/forgot-password/, 'Forgot password'],
  [/^\/reset-password/, 'Reset password'],
  [/^\/privacy/, 'Privacy policy'],
  [/^\/terms/, 'Terms of service'],
];

/** Tells the server which page was opened, for the activity page. Only the address is sent, and only when logged in. */
function useActivity() {
  const { pathname } = useLocation();
  const { status } = useAuth();
  useEffect(() => {
    if (status === 'authenticated' && !pathname.startsWith('/playground/shared/')) {
      api('/api/activity', { method: 'POST', body: { path: pathname } }).catch(() => { /* never worth interrupting anybody for */ });
    }
  }, [pathname, status]);
}

function useRouteEffects() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (!hash) window.scrollTo({ top: 0 });
    const title = TITLES.find(([re]) => re.test(pathname))?.[1];
    document.title = title ? `${title} · Backend Playground` : 'Backend Playground';
  }, [pathname, hash]);

  // After a page change, keyboard and screen reader users continue at the new page, not at the old link.
  const shownPath = useRef(pathname);
  useEffect(() => {
    if (shownPath.current === pathname) return;
    shownPath.current = pathname;
    const main = document.getElementById('main');
    if (main && !main.contains(document.activeElement)) main.focus({ preventScroll: true });
  }, [pathname]);
}

/** Old addresses (bookmarks, emails) keep working. */
function LegacyLab({ kind }: { kind: 'p' | 'f' }) {
  const { id = '' } = useParams();
  return <Navigate to={`/playground/${kind}/${id}`} replace />;
}

/** The command bar, the import window and everything that floats over the page. */
function Floating() {
  const { status } = useAuth();
  const { pathname } = useLocation();
  const { command, importing } = useOpen();
  const pet = usePet();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        ui.toggleCommand();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return (
    <>
      <ScrollLine />
      <Dock />
      <ErrorBoundary quiet>
        <Suspense>
          {command && <CommandBar />}
          {importing && status === 'authenticated' && <ImportWindow {...importing} />}
        </Suspense>
      </ErrorBoundary>
      {pathname === '/' && pet && <Pet />}
      <Cursor />
    </>
  );
}

export function App() {
  useRouteEffects();
  useActivity();
  const { pathname } = useLocation();
  return (
    <>
      <a href="#main" className="skip-link" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus(); }}>Skip to content</a>
      {!QUIET.test(pathname) && <SiteHeader />}
      <main id="main" tabIndex={-1}>
      <ErrorBoundary>
        <Suspense fallback={<div className="container"><PageSkeleton /></div>}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/login" element={<GuestOnly><AuthPage mode="login" /></GuestOnly>} />
            <Route path="/signup" element={<GuestOnly><AuthPage mode="signup" /></GuestOnly>} />
            <Route path="/forgot-password" element={<GuestOnly><ForgotPassword /></GuestOnly>} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/terms" element={<Terms />} />
            <Route element={<RequireAuth />}>
              <Route path="/playground/p/:projectId" element={<LabProject />} />
              <Route path="/playground/f/:fileId" element={<LabEditor />} />
              <Route path="/playground/s/:fileId" element={<Study />} />
              <Route path="/playground/c/:beforeId/:afterId" element={<CompareProjects />} />
              <Route path="/playground/shared/:token" element={<SharedProject />} />
              <Route path="/dry-run" element={<DryRunHome />} />
              <Route path="/dry-run/:slug" element={<DryRunPlayer />} />
              <Route path="/settings" element={<Settings />} />
            </Route>
            <Route element={<RequireAuth admin />}>
              <Route path="/admin" element={<Admin />} />
            </Route>
            {['/dashboard', '/java', '/roadmap', '/planner', '/planly'].map((old) => <Route key={old} path={old} element={<Navigate to="/" replace />} />)}
            {['/playground', '/lab'].map((old) => <Route key={old} path={old} element={<Navigate to="/#projects" replace />} />)}
            <Route path="/lab/p/:id" element={<LegacyLab kind="p" />} />
            <Route path="/lab/f/:id" element={<LegacyLab kind="f" />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </ErrorBoundary>
      </main>
      <Floating />
    </>
  );
}
