import { Code2, Database, Keyboard, Network } from 'lucide-react';
import { lazy, Suspense, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { siApachemaven, siDocker, siFlyway, siGit, siHibernate, siKubernetes, siNextdotjs, siNodedotjs, siOpenjdk, siPostgresql, siReact, siRedis, siSpringboot, siSpringsecurity, siTypescript } from 'simple-icons';
import { Heading, Marquee } from '../../components/site/bits';
import { Brand } from '../../components/site/Brand';
import { useAuth } from '../../lib/auth';
import { takeImport, ui } from '../../lib/ui';
import { Contact } from './Contact';
import { Hero } from './Hero';
import { Projects } from './Projects';
import { Todo } from './Todo';

const LeetCode = lazy(() => import('./LeetCode'));
const DryRunTeaser = lazy(() => import('./DryRunTeaser'));

const TECH = [siOpenjdk, siSpringboot, siSpringsecurity, siHibernate, siPostgresql, siFlyway, siRedis, siApachemaven, siDocker, siKubernetes, siGit, siTypescript, siReact, siNextdotjs, siNodedotjs];

/** The whole site on one page. You only leave it to open a project or a dry run. */
export default function Home() {
  const { status } = useAuth();
  const { hash, key } = useLocation();
  const authed = status === 'authenticated';

  // The links in the header and the dock point at places on this page. The place may still be loading, so look for it for a moment.
  useEffect(() => {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!hash) {
      window.scrollTo({ top: 0, behavior: calm || key === 'default' ? 'auto' : 'smooth' });
      return;
    }
    let tries = 0;
    const id = window.setInterval(() => {
      const target = document.getElementById(hash.slice(1));
      if (target || ++tries > 30) window.clearInterval(id);
      target?.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
      if (hash === '#todo') target?.querySelector('input')?.focus({ preventScroll: true });
    }, 100);
    return () => window.clearInterval(id);
  }, [hash, key, status]);

  // A visitor pasted a link and then signed up: go on where they were.
  useEffect(() => {
    if (!authed) return;
    const url = takeImport();
    if (url) ui.openImport({ url });
  }, [authed]);

  return (
    <div className="home">
      <Hero />
      <Marquee>{TECH.map((t) => <span key={t.slug} className="tool"><Brand icon={t} size={20} />{t.title}</span>)}</Marquee>
      <div className="container">
        {authed && <Projects />}
        {status === 'anonymous' && <WhatItDoes />}
        <Suspense fallback={<div style={{ minHeight: 420 }} />}>
          {authed && <LeetCode />}
          {authed && <Todo />}
          <DryRunTeaser />
        </Suspense>
      </div>
      <Contact />
      <footer className="site-footer container">
        <span>Backend Playground</span>
        <nav aria-label="Footer"><Link to="/#projects">Projects</Link><Link to="/dry-run">Dry Run</Link><Link to="/#contact">Contact</Link><Link to="/privacy">Privacy</Link><Link to="/terms">Terms</Link></nav>
      </footer>
      {authed && <DropAnywhere />}
    </div>
  );
}

function WhatItDoes() {
  const parts = [
    { icon: <Network />, title: 'See how it works', text: 'The architecture as a story: which file gets the request, what it checks, where it is stored.' },
    { icon: <Keyboard />, title: 'Retype it', text: 'Rebuild the project line by line in the order it would be written, with a reason for every line.' },
    { icon: <Database />, title: 'Find anything', text: 'Search all the code, follow a table to the classes that use it, or paste an error to find its line.' },
  ];
  return (
    <section id="projects" className="section reveal">
      <Heading icon={<Code2 size={26} />} title="What you get from an import" />
      <div className="does">{parts.map((p) => <div key={p.title}>{p.icon}<h3>{p.title}</h3><p>{p.text}</p></div>)}</div>
    </section>
  );
}

/** Drop a zip on any part of the page to import it. */
function DropAnywhere() {
  const [over, setOver] = useState(false);
  useEffect(() => {
    let left = 0;
    const files = (e: DragEvent) => e.dataTransfer?.types.includes('Files');
    const onOver = (e: DragEvent) => {
      if (!files(e)) return;
      e.preventDefault();
      setOver(true);
      window.clearTimeout(left); // "over" repeats all the time while a file hangs over the page
      left = window.setTimeout(() => setOver(false), 200);
    };
    const onDrop = (e: DragEvent) => {
      if (!files(e)) return;
      e.preventDefault();
      setOver(false);
      const file = e.dataTransfer?.files[0];
      if (file) ui.openImport({ file });
    };
    window.addEventListener('dragover', onOver);
    window.addEventListener('drop', onDrop);
    return () => {
      window.clearTimeout(left);
      window.removeEventListener('dragover', onOver);
      window.removeEventListener('drop', onDrop);
    };
  }, []);
  return over ? <div className="drop-anywhere"><span className="serif">Let go to import</span></div> : null;
}
