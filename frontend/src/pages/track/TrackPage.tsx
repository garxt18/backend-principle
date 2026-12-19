import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { TRACKS, type TrackId } from '../../lib/tracks';
import { RoadmapLevels } from './RoadmapLevels';
import { TrackOverview } from './TrackOverview';

/**
 * One page per track (Java & Spring Boot, Backend Roadmap). Both use exactly this layout: overview on top,
 * the track's levels below, and a link across to the other track at the end.
 */
export default function TrackPage({ track }: { track: TrackId }) {
  const other = TRACKS[track === 'java' ? 'backend' : 'java'];
  return (
    <div className="container page track-page" key={track}>
      <TrackOverview track={track} />
      <section id="levels" className="track-levels">
        <RoadmapLevels track={track} />
      </section>
      <Link to={other.path} className="track-next card card-hover">
        <span>
          <span className="tiny subtle">Next track</span>
          <strong>{other.label}</strong>
        </span>
        <ArrowRight size={18} />
      </Link>
    </div>
  );
}
