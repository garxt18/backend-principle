import { lazy, Suspense, useEffect } from 'react';
import { Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { ErrorBoundary, GuestOnly, RequireAuth } from './components/layout/Guards';
import { Navbar } from './components/layout/Navbar';
import { PageSkeleton } from './components/ui';

// Each page is its own chunk: the home page does not download the Rebuild Lab editor.
const Home = lazy(() => import('./pages/Home'));
const AuthPage = lazy(() => import('./pages/AuthPage'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const ResetPassword = lazy(() => import('./pages/ResetPassword'));
const TrackPage = lazy(() => import('./pages/track/TrackPage'));
const LabHome = lazy(() => import('./pages/playground/LabHome'));
const LabProject = lazy(() => import('./pages/playground/LabProject'));
const LabEditor = lazy(() => import('./pages/playground/LabEditor'));
const Study = lazy(() => import('./pages/playground/Study'));
const Settings = lazy(() => import('./pages/Settings'));
const Admin = lazy(() => import('./pages/Admin'));
const NotFound = lazy(() => import('./pages/NotFound'));

const TITLES: [RegExp, string][] = [
  [/^\/java/, 'Java & Spring Boot'],
  [/^\/roadmap/, 'Backend Roadmap'],
  [/^\/playground/, 'Playground'],
  [/^\/settings/, 'Settings'],
  [/^\/admin/, 'Admin'],
  [/^\/login/, 'Log in'],
  [/^\/signup/, 'Sign up'],
  [/^\/forgot-password/, 'Forgot password'],
  [/^\/reset-password/, 'Reset password'],
];

function useRouteEffects() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (!hash) window.scrollTo({ top: 0 });
    const title = TITLES.find(([re]) => re.test(pathname))?.[1];
    document.title = title ? `${title} · Backend Playground` : 'Backend Playground';
  }, [pathname, hash]);
}

/** Old addresses (bookmarks, emails) keep working after the split into /java, /roadmap and /playground. */
function LegacyLab({ kind }: { kind: 'p' | 'f' }) {
  const { id = '' } = useParams();
  return <Navigate to={`/playground/${kind}/${id}`} replace />;
}

export function App() {
  useRouteEffects();
  return (
    <>
      <Navbar />
      <ErrorBoundary>
        <Suspense fallback={<div className="container"><PageSkeleton /></div>}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/login" element={<GuestOnly><AuthPage mode="login" /></GuestOnly>} />
            <Route path="/signup" element={<GuestOnly><AuthPage mode="signup" /></GuestOnly>} />
            <Route path="/forgot-password" element={<GuestOnly><ForgotPassword /></GuestOnly>} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route element={<RequireAuth />}>
              <Route path="/java" element={<TrackPage track="java" />} />
              <Route path="/roadmap" element={<TrackPage track="backend" />} />
              <Route path="/playground" element={<LabHome />} />
              <Route path="/playground/p/:projectId" element={<LabProject />} />
              <Route path="/playground/f/:fileId" element={<LabEditor />} />
              <Route path="/playground/s/:fileId" element={<Study />} />
              <Route path="/settings" element={<Settings />} />
            </Route>
            <Route element={<RequireAuth admin />}>
              <Route path="/admin" element={<Admin />} />
            </Route>
            <Route path="/dashboard" element={<Navigate to="/" replace />} />
            <Route path="/planly" element={<Navigate to="/java" replace />} />
            <Route path="/lab" element={<Navigate to="/playground" replace />} />
            <Route path="/lab/p/:id" element={<LegacyLab kind="p" />} />
            <Route path="/lab/f/:id" element={<LegacyLab kind="f" />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </ErrorBoundary>
    </>
  );
}
