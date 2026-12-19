import { MailCheck } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Button, Field } from '../components/ui';
import { api, ApiError } from '../lib/api';

/** Step 1 of "forgot password": ask for the email. The answer never says whether the account exists. */
export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api('/api/auth/forgot-password', { method: 'POST', body: { email } });
      setSent(true);
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError(0, { detail: 'Network error - is the server running?' }));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-wrap">
      {sent ? (
        <div className="card auth-card stack-lg">
          <span className="feature-icon"><MailCheck size={20} /></span>
          <div>
            <h1>Check your email</h1>
            <p className="muted">If an account exists for <strong>{email}</strong>, a reset link is on its way. It works once and expires in 30 minutes. Look in spam if it does not show up.</p>
          </div>
          <Link to="/login" className="btn btn-primary btn-lg">Back to log in</Link>
        </div>
      ) : (
        <form className="card auth-card stack-lg" onSubmit={submit}>
          <div>
            <h1>Forgot your password?</h1>
            <p className="muted">Enter your account email and we will send you a link to choose a new one.</p>
          </div>
          {error && <div className="alert alert-danger" role="alert">{error.message}</div>}
          <Field label="Email" error={error?.fieldErrors.email}>
            <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" autoFocus />
          </Field>
          <Button type="submit" variant="primary" size="lg" loading={busy}>Send reset link</Button>
          <p className="small muted" style={{ textAlign: 'center' }}>Remembered it? <Link className="link" to="/login">Log in</Link></p>
        </form>
      )}
    </div>
  );
}
