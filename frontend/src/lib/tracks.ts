import type { Level } from './types';

/**
 * The roadmap is shown as two separate tracks, each on its own page with the same layout:
 * the playlist levels (Java Basics, Advanced Java, Spring Boot) and every other backend level.
 */
export type TrackId = 'java' | 'backend';

export interface TrackInfo {
  id: TrackId;
  path: string;
  label: string;
  eyebrow: string;
  title: string;
  intro: string;
}

export const TRACKS: Record<TrackId, TrackInfo> = {
  java: {
    id: 'java',
    path: '/java',
    label: 'Java & Spring Boot',
    eyebrow: 'Track 01 · Java & Spring Boot',
    title: 'Java & Spring Boot',
    intro: "Coder Army's Java Basics, Advanced Java and Spring Boot playlists, lecture by lecture, with a practice task for each one.",
  },
  backend: {
    id: 'backend',
    path: '/roadmap',
    label: 'Backend Roadmap',
    eyebrow: 'Track 02 · Backend Roadmap',
    title: 'Backend Roadmap',
    intro: 'Everything around the language: Git, APIs, databases, security, testing, caching, Kafka, microservices, system design, Docker and Kubernetes.',
  },
};

export const trackOf = (level: Level): TrackId => (level.playlist ? 'java' : 'backend');

export const levelsOf = (levels: Level[], track: TrackId) => levels.filter((l) => trackOf(l) === track);

/** Deep link to a level on whichever page it lives. */
export const levelHref = (level: Pick<Level, 'levelNumber' | 'playlist'>) =>
  `${level.playlist ? TRACKS.java.path : TRACKS.backend.path}#level-${level.levelNumber}`;
