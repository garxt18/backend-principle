import { ArrowRight, BookOpen, CheckCircle2, CalendarCheck, ExternalLink, Flame, Layers, Play, Target } from 'lucide-react';
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Youtube } from '../../components/icons';
import { Button, ErrorState, PageSkeleton, Progress, Ring } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { pct } from '../../lib/format';
import { STRIVER_A2Z, STRIVER_PLAYLIST, followedFor, watchFor } from '../../lib/learn';
import { useMyResources, useProgress, useRoadmap, useSetTopicStatus } from '../../lib/queries';
import { levelsOf, TRACKS, type TrackId } from '../../lib/tracks';

/** Top of a track page: what to do next in this track, streak and the track's progress. Its levels follow below. */
export function TrackOverview({ track }: { track: TrackId }) {
  const info = TRACKS[track];
  const { user } = useAuth();
  const roadmap = useRoadmap();
  const progress = useProgress();
  const mine = useMyResources();
  const setStatus = useSetTopicStatus();

  const next = useMemo(() => {
    if (!roadmap.data || !progress.data) return null;
    const done = new Set(progress.data.topics.filter((t) => t.status === 'DONE').map((t) => t.topicId));
    for (const level of levelsOf(roadmap.data, track)) {
      const topic = level.topics.find((t) => !done.has(t.id));
      if (topic) return { topic, level, levelDone: level.topics.filter((t) => done.has(t.id)).length };
    }
    return null;
  }, [roadmap.data, progress.data, track]);

  if (roadmap.isPending || progress.isPending) return <PageSkeleton />;
  if (progress.error || roadmap.error) return <ErrorState error={progress.error ?? roadmap.error} />;
  const p = progress.data!;
  const trackLevelIds = new Set(levelsOf(roadmap.data!, track).map((l) => l.id));
  const levels = p.levels.filter((l) => trackLevelIds.has(l.levelId));
  const t = levels.reduce((acc, l) => ({ done: acc.done + l.topicsDone, total: acc.total + l.topicsTotal, hDone: acc.hDone + l.hoursDone, hTotal: acc.hTotal + l.hoursTotal }), { done: 0, total: 0, hDone: 0, hTotal: 0 });
  const trackPct = pct(t.hDone, t.hTotal || 1);
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const watch = next ? watchFor(next.level, next.topic, mine.data) : null;
  const followed = next ? followedFor(next.level, mine.data) : null;
  const levelPct = next ? pct(next.levelDone, next.level.topics.length) : 100;

  return (
    <>
      <header className="track-head">
        <div>
          <div className="eyebrow">{info.eyebrow}</div>
          <h1>{info.title}</h1>
          <p>{greeting}, {user?.displayName.split(' ')[0]}. {info.intro}</p>
        </div>
        <Ring value={trackPct} size={84}><div><strong>{trackPct}%</strong><div className="tiny subtle">track</div></div></Ring>
      </header>

      {next ? (
        <div className="card continue-card">
          <div className="continue-main">
            <div className="row" style={{ gap: 6, marginBottom: 8 }}>
              <span className="badge badge-accent">Level {next.level.levelNumber} · {next.level.title}</span>
              {next.topic.lectureNumber && <span className="badge">Lecture {next.topic.lectureNumber}</span>}
            </div>
            <div className="tiny subtle" style={{ textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 600 }}>Continue with</div>
            <h2 className="continue-title">{next.topic.title}</h2>
            {next.topic.description && <p className="muted small" style={{ marginTop: 4 }}>{next.topic.description}</p>}
            <div className="row" style={{ marginTop: 14 }}>
              {watch && (
                <a className="btn btn-primary" href={watch.url} target="_blank" rel="noopener noreferrer">
                  {watch.source === 'lecture' ? <Play size={15} /> : <ExternalLink size={15} />} {watch.source === 'lecture' ? `Watch lecture ${next.topic.lectureNumber}` : `Open: ${watch.label}`}
                </a>
              )}
              <Button variant="outline" loading={setStatus.isPending} onClick={() => setStatus.mutate({ topicId: next.topic.id, status: 'DONE' })}>
                <CheckCircle2 size={15} /> Mark done
              </Button>
              <Link to={`#level-${next.level.levelNumber}`} className="btn btn-ghost">Open the level <ArrowRight size={15} /></Link>
            </div>
            {followed ? (
              <p className="tiny subtle" style={{ marginTop: 10 }}>
                Following <a className="link" href={followed.url} target="_blank" rel="noopener noreferrer">{followed.title}</a>{followed.channel ? ` · ${followed.channel}` : ''}
                {watch?.source === 'playlist' && ' - this lecture\'s exact link was not found, so it opens the playlist (add your own link from the roadmap).'}
              </p>
            ) : (
              <p className="tiny subtle" style={{ marginTop: 10 }}>No resource chosen for this level yet - <Link className="link" to={`#level-${next.level.levelNumber}`}>pick the one you will follow</Link>.</p>
            )}
          </div>
          <div className="continue-side">
            <Ring value={levelPct} size={92}><div><strong>{levelPct}%</strong><div className="tiny subtle">level</div></div></Ring>
            <span className="small muted">{next.levelDone} / {next.level.topics.length} topics</span>
          </div>
        </div>
      ) : (
        <div className="card continue-card"><div className="continue-main"><h2 className="continue-title">Track complete</h2><p className="muted">Every topic in {info.label} is done.</p></div></div>
      )}

      <div className="grid grid-4 stagger" style={{ marginTop: 14 }}>
        <div className="card stat-card">
          <span className="stat-label"><Flame size={14} /> Streak</span>
          <span className="stat-value">{p.currentStreakDays}<span className="subtle" style={{ fontSize: 14, fontWeight: 500 }}> days</span></span>
          <span className="stat-sub">Finish or update a topic every day to keep it alive</span>
        </div>
        <div className="card stat-card">
          <span className="stat-label"><CalendarCheck size={14} /> This week</span>
          <span className="stat-value">{p.topicsDoneLast7Days}<span className="subtle" style={{ fontSize: 14, fontWeight: 500 }}> topics</span></span>
          <span className="stat-sub">Finished in the last 7 days</span>
        </div>
        <div className="card stat-card">
          <span className="stat-label"><BookOpen size={14} /> Topics</span>
          <span className="stat-value">{t.done}<span className="subtle" style={{ fontSize: 14, fontWeight: 500 }}> / {t.total}</span></span>
          <Progress value={pct(t.done, t.total || 1)} />
        </div>
        <div className="card stat-card">
          <span className="stat-label"><Layers size={14} /> Hours</span>
          <span className="stat-value">{t.hDone}<span className="subtle" style={{ fontSize: 14, fontWeight: 500 }}> / {t.hTotal} h</span></span>
          <span className="stat-sub">{trackPct}% of this track's estimated time</span>
        </div>
      </div>

      <div className="grid grid-2" style={{ marginTop: 14 }}>
        <div className="card">
          <div className="card-head">
            <span className="card-title">Levels</span>
            <a href="#levels" className="link small">All levels</a>
          </div>
          <div className="stack" style={{ gap: 10 }}>
            {levels.slice(0, 8).map((l) => (
              <div key={l.levelId}>
                <div className="row-between small"><span className="truncate"><span className="subtle">L{l.levelNumber}</span> {l.title}</span><span className="muted nowrap">{l.topicsDone}/{l.topicsTotal}</span></div>
                <Progress value={l.percent} tone={l.percent === 100 ? 'success' : undefined} className="progress-thin" />
              </div>
            ))}
          </div>
        </div>
        <div className="card dsa-card">
          <span className="card-title">DSA practice</span>
          <p className="muted small" style={{ margin: '6px 0 14px' }}>
            Follow Striver&apos;s A2Z sheet on takeUforward directly - it already tracks your solved problems, so there is no copy of it here.
          </p>
          <div className="row">
            <a className="btn btn-primary" href={STRIVER_A2Z} target="_blank" rel="noopener noreferrer"><Target size={15} /> Open Striver&apos;s A2Z sheet</a>
            <a className="btn btn-outline" href={STRIVER_PLAYLIST} target="_blank" rel="noopener noreferrer"><Youtube size={15} /> A2Z video playlist</a>
          </div>
        </div>
      </div>
    </>
  );
}
