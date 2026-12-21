import { ArrowRight, Play } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { siGithub } from 'simple-icons';
import { Brand } from '../../components/site/Brand';
import { Button } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { keepImport, lastPlace, ui } from '../../lib/ui';
import { Layers } from './Layers';

/** The first screen: what the site is for, and the one thing to do. */
export function Hero() {
  const { status, user } = useAuth();
  const navigate = useNavigate();
  const [url, setUrl] = useState('');
  const zip = useRef<HTMLInputElement>(null);
  const authed = status === 'authenticated';
  const last = user && lastPlace(user.id);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (authed) {
      ui.openImport({ url: url.trim() });
    } else {
      keepImport(url.trim()); // the import goes on after signing up, see Home
      navigate('/signup');
    }
  };

  return (
    <section className="hero container">
      <div className="hero-text">
        <h1>Take any project apart.</h1>
        <p>Bring in a repository and follow a request through it: which file gets it, what is checked, and where it is stored.</p>
        <form className="hero-import" onSubmit={submit}>
          <Brand icon={siGithub} size={22} />
          <input required type="text" inputMode="url" maxLength={500} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="github.com/owner/project" aria-label="Link to a public GitHub repository" autoCapitalize="off" autoComplete="off" spellCheck={false} />
          <Button type="submit" variant="primary" disabled={status === 'loading'}>Import <ArrowRight size={17} /></Button>
        </form>
        <p className="hero-or">
          {authed ? <>Or <button type="button" onClick={() => zip.current?.click()}>choose a zip</button><span className="with-mouse">, or drop one anywhere on this page</span>.</> : <>Or <Link to="/signup">create a free account</Link> and drop in a zip.</>}
        </p>
        <input ref={zip} type="file" accept=".zip,application/zip" hidden onChange={(e) => { const file = e.target.files?.[0]; if (file) ui.openImport({ file }); e.target.value = ''; }} />
        {last && (
          <Link to={last.href} className="hero-last">
            <Play size={13} fill="currentColor" /><span className="truncate">Continue <b>{last.title}</b> in {last.project}</span>
          </Link>
        )}
      </div>
      <Layers />
    </section>
  );
}
