import { CheckCircle2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Button, Field } from '../components/ui';
import { api, ApiError } from '../lib/api';

/** Step 2 of "forgot password": the emailed link opens this page with ?token=... */
export default function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const mismatch = confirm.length > 0 && confirm !== password;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (mismatch) return;
    setBusy(true);
    setError(null);
    try {
      await api('/api/auth/reset-password', { method: 'POST', body: { token, password } });
      setDone(true);
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError(0, { detail: 'Network error - is the server running?' }));
    } finally {
      setBusy(false);
    }
  }

  if (!token) {
    return (
      <div className="auth-wrap">
        <div className="card auth-card stack-lg">
          <h1>This link is incomplete</h1>
          <p className="muted">Open the link from your email again, or ask for a new one.</p>
          <Link to="/forgot-password" className="btn btn-primary btn-lg">Get a new link</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="auth-wrap">
      {done ? (
        <div className="card auth-card stack-lg">
          <span className="feature-icon"><CheckCircle2 size={20} /></span>
          <div>
            <h1>Password changed</h1>
            <p className="muted">You were logged out on every device. Log in with your new password.</p>
          </div>
          <Link to="/login" className="btn btn-primary btn-lg">Log in</Link>
        </div>
      ) : (
        <form className="card auth-card stack-lg" onSubmit={submit}>
          <div>
            <h1>Choose a new password</h1>
            <p className="muted">At least 8 characters.</p>
          </div>
          {error && (
            <div className="alert alert-danger" role="alert">
              {error.message} {error.status === 400 && !error.fieldErrors.password && <Link className="link" to="/forgot-password">Get a new link</Link>}
            </div>
          )}
          <Field label="New password" error={error?.fieldErrors.password}>
            <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} maxLength={128} autoComplete="new-password" autoFocus />
          </Field>
          <Field label="Repeat new password" error={mismatch ? 'The passwords do not match' : undefined}>
            <input className="input" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required autoComplete="new-password" />
          </Field>
          <Button type="submit" variant="primary" size="lg" loading={busy} disabled={mismatch}>Save new password</Button>
        </form>
      )}
    </div>
  );
}
