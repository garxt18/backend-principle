import { JavaOverview } from './JavaOverview';
import { RoadmapLevels } from './RoadmapLevels';

/** The Java & Spring Boot side of the app on one page: what to do next on top, the whole roadmap below. */
export default function JavaTrack() {
  return (
    <div className="container page">
      <JavaOverview />
      <section id="roadmap" className="track-section">
        <RoadmapLevels />
      </section>
    </div>
  );
}
