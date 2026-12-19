import { ArrowUpRight, Coffee, Server, Upload } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { TiltCard } from '../components/TiltCard';
import { useAuth } from '../lib/auth';
import { TRACKS } from '../lib/tracks';

const BUILD_ORDER = ['pom.xml', 'application.yml', 'V1__schema.sql', 'Task.java', 'TaskRepository.java', 'TaskService.java', 'TaskController.java'];

/**
 * Home: the hero, then the two roadmap tracks as two big buttons, each opening its own page,
 * and the Backend Playground below them. Logged-out visitors log in first and land where they clicked.
 */
export default function Home() {
  const { status, user } = useAuth();
  const authed = status === 'authenticated' && !!user;
  const go = (to: string) => (authed ? { to } : { to: '/login', state: { from: to } });

  return (
    <>
      <section className="home-hero">
        <div className="container">
          <span className="hero-pill"><span className="pulse-dot" /> {authed ? `Welcome back, ${user!.displayName.split(' ')[0]}` : 'Free · Hindi + English resources'}</span>
          <h1>Become a <em>production-ready</em> backend engineer.</h1>
          <p className="lead">Follow the Java and Spring Boot playlists, work through the backend roadmap, and take real projects apart until every line makes sense.</p>
        </div>
      </section>

      <section className="container home-tracks" aria-label="Roadmap tracks">
        <TrackButton
          {...go(TRACKS.java.path)}
          num="01"
          icon={<Coffee size={22} />}
          title={TRACKS.java.label}
          text="Java Basics, Advanced Java and Spring Boot, lecture by lecture."
          meta="3 levels · 100 lectures"
        />
        <TrackButton
          {...go(TRACKS.backend.path)}
          num="02"
          icon={<Server size={22} />}
          title={TRACKS.backend.label}
          text="APIs, databases, security, caching, Kafka, system design, Docker and Kubernetes."
          meta="14 levels · up to system design"
        />
      </section>

      <section className="container">
        <Link {...go('/playground')} className="playground-band">
          <div className="pb-copy">
            <span className="eyebrow">Backend Playground</span>
            <h2>Take a real project apart, file by file.</h2>
            <p>Upload a Spring Boot, Next.js or TypeScript project as a zip. It is laid out in the order a senior engineer would write it, and every line says what it does and why.</p>
            <span className="btn btn-primary"><Upload size={16} /> Open the playground</span>
          </div>
          <ol className="pb-order" aria-label="Example build order">
            {BUILD_ORDER.map((f, i) => (
              <li key={f} style={{ animationDelay: `${120 + i * 70}ms` }}>
                <span className="pb-step">{String(i + 1).padStart(2, '0')}</span>
                <span className="mono">{f}</span>
              </li>
            ))}
          </ol>
        </Link>
      </section>

      <footer className="footer">
        <div className="container row-between">
          <span>Backend Playground · Java · Spring Boot · PostgreSQL</span>
          <span className="mono">learn → build → break → debug → improve → repeat</span>
        </div>
      </footer>
    </>
  );
}

function TrackButton({ to, state, num, icon, title, text, meta }: {
  to: string; state?: unknown; num: string; icon: ReactNode; title: string; text: string; meta: string;
}) {
  return (
    <TiltCard to={to} state={state} className="track-btn">
      <span className="tb-glare" aria-hidden />
      <span className="tb-top">
        <span className="tb-icon">{icon}</span>
        <span className="tb-num mono">{num}</span>
      </span>
      <span className="tb-title">{title}</span>
      <span className="tb-text">{text}</span>
      <span className="tb-foot">
        <span className="tiny subtle">{meta}</span>
        <span className="tb-go"><ArrowUpRight size={18} /></span>
      </span>
    </TiltCard>
  );
}
