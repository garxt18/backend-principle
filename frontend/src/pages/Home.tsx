import { ArrowRight, Coffee, FolderGit2, Hammer, ListChecks, Target } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../lib/auth';

/**
 * The front door. Right under the hero sit the two separate parts of the app - the Java & Spring Boot roadmap
 * and the Backend Playground - each opening its own page. Logged-out visitors are sent to log in first and
 * land on the part they picked.
 */
export default function Home() {
  const { status, user } = useAuth();
  const authed = status === 'authenticated' && user;

  return (
    <>
      <section className="home-hero">
        <div className="container">
          <span className="hero-pill">{authed ? `Welcome back, ${user.displayName.split(' ')[0]}` : 'Free · Hindi + English resources'}</span>
          <h1>
            Become a <span className="gradient-text">production-ready</span> backend engineer.
          </h1>
          <p className="lead">Two things, kept apart: the Java &amp; Spring Boot roadmap you follow, and a playground where you take real codebases apart.</p>

          <div className="doors">
            <Door
              to="/java"
              authed={!!authed}
              className="door-java"
              icon={<Coffee size={26} />}
              tag="Roadmap"
              title="Java & Spring Boot"
              text="Coder Army's Java Basics, Advanced Java and Spring Boot playlists lecture by lecture, then the rest of the backend roadmap up to system design."
              chips={['Java', 'Spring Boot', '17 levels']}
              cta="Open the roadmap"
            />
            <Door
              to="/playground"
              authed={!!authed}
              className="door-play"
              icon={<FolderGit2 size={26} />}
              tag="Playground"
              title="Backend Playground"
              text="Upload any Spring Boot, Next.js or TypeScript project and rebuild it file by file, in the order a senior engineer would write it."
              chips={['Rebuild Lab', 'Spring Boot', 'Next.js']}
              cta="Open the playground"
            />
          </div>
        </div>
      </section>

      <section className="container">
        <div className="home-strip stagger">
          <Feature icon={<ListChecks size={20} />} title="Track every lecture" text="Mark topics done, keep a streak, and pick the Hindi or English resource you follow for each level." />
          <Feature icon={<Hammer size={20} />} title="Rebuild to understand" text="Every line says what it does and why you type it. Download your progress and sync it back from your IDE." />
          <Feature icon={<Target size={20} />} title="DSA on the side" text="Striver's A2Z sheet is one tap away - no copy of it here, your solved problems stay on takeUforward." />
        </div>
      </section>

      <footer className="footer">
        <div className="container row-between">
          <span>Backend Playground · Java · Spring Boot · PostgreSQL</span>
          <span>learn → build → break → debug → improve → repeat</span>
        </div>
      </footer>
    </>
  );
}

function Door({ to, authed, className, icon, tag, title, text, chips, cta }: {
  to: string; authed: boolean; className: string; icon: ReactNode; tag: string; title: string; text: string; chips: string[]; cta: string;
}) {
  return (
    <Link to={authed ? to : '/login'} state={authed ? undefined : { from: to }} className={`door ${className}`}>
      <span className="door-tag">{tag}</span>
      <span className="door-icon">{icon}</span>
      <h2>{title}</h2>
      <p>{text}</p>
      <div className="door-chips">{chips.map((c) => <span key={c}>{c}</span>)}</div>
      <span className="door-cta">{cta} <ArrowRight size={17} /></span>
    </Link>
  );
}

function Feature({ icon, title, text }: { icon: ReactNode; title: string; text: string }) {
  return (
    <div className="card">
      <span className="feature-icon">{icon}</span>
      <div>
        <h3>{title}</h3>
        <p className="muted small" style={{ marginTop: 4 }}>{text}</p>
      </div>
    </div>
  );
}
