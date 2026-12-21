import { useQuery } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { siGithub, siGoogle, type SimpleIcon } from 'simple-icons';
import { Brand } from '../components/site/Brand';
import { Button, Field, PasswordInput } from '../components/ui';
import { api, ApiError } from '../lib/api';
import { useAuth } from '../lib/auth';
import type { AuthResponse } from '../lib/types';

export default function AuthPage({ mode }: { mode: 'login' | 'signup' }) {
  const { signIn } = useAuth();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState(false);
  const isSignup = mode === 'signup';
  const providers = useQuery({
    queryKey: ['auth-providers'],
    queryFn: () => api<{ google: boolean; github: boolean }>('/api/auth/providers'),
    staleTime: Infinity,
    retry: false,
  });
  // Set by the server when "Continue with Google" or "Continue with GitHub" did not work out.
  const providerError = {
    google: 'Google sign-in was cancelled or failed. Please try again.',
    github: 'GitHub sign-in was cancelled or failed. Please try again.',
    unverified: 'That account has no verified email, so we cannot use it to sign in.',
    disabled: 'This account is disabled. Contact the admin.',
  }[new URLSearchParams(location.search).get('error') ?? ''];

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const body = isSignup ? { email, password, displayName: name } : { email, password };
      const auth = await api<AuthResponse>(isSignup ? '/api/auth/register' : '/api/auth/login', { method: 'POST', body });
      signIn(auth); // GuestOnly, which wraps this page, now sends the user on
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError(0, { detail: 'Network error - is the server running?' }));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-wrap">
      <form className="card auth-card stack-lg" onSubmit={submit} noValidate={false}>
        <div>
          <h1>{isSignup ? 'Create your account' : 'Welcome back'}</h1>
          <p className="muted">{isSignup ? 'Free, takes 20 seconds. Your projects are private to you.' : 'Log in to continue where you left off.'}</p>
        </div>
        {(error || providerError) && <div className="alert alert-danger" role="alert">{error?.message ?? providerError}</div>}
        <div className="auth-social">
          <Social id="google" name="Google" icon={siGoogle} ready={providers.data?.google} />
          <Social id="github" name="GitHub" icon={siGithub} ready={providers.data?.github} />
        </div>
        <div className="or-divider"><span>or with email</span></div>
        {isSignup && (
          <Field label="Your name" error={error?.fieldErrors.displayName}>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={80} autoComplete="name" autoFocus />
          </Field>
        )}
        <Field label="Email" error={error?.fieldErrors.email}>
          <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" autoFocus={!isSignup} />
        </Field>
        <Field label="Password" hint={isSignup ? '8 to 72 characters' : undefined} error={error?.fieldErrors.password}>
          <PasswordInput value={password} onChange={(e) => setPassword(e.target.value)} required minLength={isSignup ? 8 : undefined} maxLength={isSignup ? 72 : undefined} autoComplete={isSignup ? 'new-password' : 'current-password'} />
        </Field>
        {!isSignup && (
          <Link className="link small auth-forgot" to="/forgot-password">Forgot password?</Link>
        )}
        <Button type="submit" variant="primary" size="lg" loading={busy}>{isSignup ? 'Create account' : 'Log in'}</Button>
        {isSignup && <p className="tiny subtle">By signing up you accept the <Link className="link" to="/terms">terms</Link> and the <Link className="link" to="/privacy">privacy policy</Link>.</p>}
        <p className="small muted" style={{ textAlign: 'center' }}>
          {isSignup ? <>Already have an account? <Link className="link" to="/login" state={location.state}>Log in</Link></> : <>New here? <Link className="link" to="/signup" state={location.state}>Create an account</Link></>}
        </p>
      </form>
    </div>
  );
}

/** A full page change, not a fetch: the sign-in goes to Google or GitHub and comes back. */
function Social({ id, name, icon, ready }: { id: 'google' | 'github'; name: string; icon: SimpleIcon; ready?: boolean }) {
  const [asked, setAsked] = useState(false);
  const label = <><Brand icon={icon} /> {name}</>;
  if (ready) return <a className="btn btn-glossy btn-lg" href={`/oauth2/authorization/${id}`} aria-label={`Continue with ${name}`}>{label}</a>;
  return (
    <>
      <button type="button" className="btn btn-glossy btn-lg" aria-label={`Continue with ${name}`} onClick={() => setAsked(true)}>{label}</button>
      {asked && <p className="small muted" role="status">{name} is not connected to this site yet. Please use your email for now.</p>}
    </>
  );
}
