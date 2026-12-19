// Types mirror the Spring Boot DTOs (records) one-to-one.

export type Role = 'USER' | 'ADMIN';
export type Language = 'HINDI' | 'ENGLISH' | 'BOTH';

export interface User {
  id: string;
  email: string;
  displayName: string;
  role: Role;
  preferredLanguage: Language;
  enabled: boolean;
  createdAt: string;
  /** false = signs in with Google only, until a password is set in Settings */
  hasPassword: boolean;
  googleLinked: boolean;
}

export interface AuthResponse {
  accessToken: string;
  tokenType: string;
  expiresIn: number;
  user: User;
}

export type ResourceLang = 'HI' | 'EN';
export type ResourceKind = 'PLAYLIST' | 'VIDEO' | 'CHANNEL' | 'COURSE' | 'DOCS';

export interface Resource {
  id: number;
  levelId: number;
  title: string;
  url: string;
  channel: string | null;
  language: ResourceLang;
  kind: ResourceKind;
  primaryPick: boolean;
  note: string | null;
  orderIndex: number;
}

export interface Topic {
  id: number;
  slug: string;
  title: string;
  description: string | null;
  practice: string | null;
  estimatedHours: number;
  orderIndex: number;
  /** Playlist levels: the lecture of the playlist that teaches this topic. */
  lectureNumber: number | null;
  /** Direct link to that lecture when known; null = open the playlist. */
  videoUrl: string | null;
}

export interface Playlist {
  name: string;
  channel: string;
  url: string;
}

export interface Level {
  id: number;
  slug: string;
  levelNumber: number;
  title: string;
  summary: string;
  whyItMatters: string | null;
  projectTitle: string | null;
  projectDescription: string | null;
  suggestedMonth: number | null;
  /** Set for the Java and Spring Boot levels, which are taught lecture-by-lecture by one playlist. */
  playlist: Playlist | null;
  totalHours: number;
  topics: Topic[];
  resources: Resource[];
}

export type TopicStatus = 'NOT_STARTED' | 'IN_PROGRESS' | 'DONE';

export interface TopicProgress {
  topicId: number;
  status: TopicStatus;
  confidence: number | null;
  notes: string | null;
  startedAt: string | null;
  completedAt: string | null;
  updatedAt: string;
}

export interface LevelProgress {
  levelId: number;
  levelNumber: number;
  title: string;
  topicsDone: number;
  topicsTotal: number;
  hoursDone: number;
  hoursTotal: number;
  percent: number;
}

export interface ProgressSummary {
  percent: number;
  topicsDone: number;
  topicsTotal: number;
  hoursDone: number;
  hoursTotal: number;
  currentStreakDays: number;
  topicsDoneLast7Days: number;
  levels: LevelProgress[];
  topics: TopicProgress[];
}

export interface MyLink {
  id: number;
  levelId: number;
  topicId: number | null;
  title: string;
  url: string;
  note: string | null;
  createdAt: string;
}

export interface ResourceChoice {
  levelId: number;
  resourceId: number | null;
  userResourceId: number | null;
  chosenAt: string;
}

export interface MyResources {
  choices: ResourceChoice[];
  links: MyLink[];
}

export type FileLayer = string;
export type Track = 'BACKEND' | 'FRONTEND';

export interface LabProject {
  id: string;
  name: string;
  description: string | null;
  template: boolean;
  fileCount: number;
  totalLines: number;
  createdAt: string;
  stack: 'SPRING' | 'NEXTJS' | 'NODE' | 'REACT' | 'WEB';
  stackLabel: string;
}

export interface LabFileEntry {
  id: string;
  path: string;
  language: string;
  layer: FileLayer;
  layerLabel: string;
  track: Track;
  buildOrder: number;
  lineCount: number;
  linesCompleted: number;
  completed: boolean;
}

export interface LabProjectDetail {
  project: LabProject;
  linesCompleted: number;
  percent: number;
  layers: { layer: FileLayer; label: string; why: string }[];
  files: LabFileEntry[];
}

export interface LabFile {
  id: string;
  projectId: string;
  path: string;
  language: string;
  layer: FileLayer;
  layerLabel: string;
  layerWhy: string;
  track: Track;
  buildOrder: number;
  positionInTrack: number;
  filesInTrack: number;
  lineCount: number;
  linesCompleted: number;
  lines: string[];
  notes: Record<string, string>;
  outline: FileOutline;
  previousFileId: string | null;
  nextFileId: string | null;
}

export interface FileOutline {
  purpose: string;
  items: { line: number; kind: string; name: string; summary: string }[];
}

export interface Explanation {
  lineNumber: number;
  code: string;
  kind: string;
  /** What the line does. */
  summary: string;
  /** Why you type it here / what breaks without it. */
  why: string;
  context: string;
  notes: { term: string; text: string }[];
}

export interface SyncResult {
  filesMatched: number;
  filesAdvanced: number;
  linesBefore: number;
  linesAfter: number;
  files: { path: string; before: number; after: number; lineCount: number; mismatchLine: number | null; expected: string | null; found: string | null }[];
  unmatched: string[];
}

export interface Page<T> {
  items: T[];
  page: number;
  size: number;
  totalItems: number;
  totalPages: number;
}

export interface AdminStats {
  users: number;
  labProjects: number;
  activeLearnersLast7Days: number;
}

// ---------------------------------------------------------------- playground insights
export type InsightSection = 'SETUP' | 'BACKEND' | 'DATABASE' | 'AI' | 'FRONTEND';

export interface Insights {
  stack: LabProject['stack'];
  stackLabel: string;
  languages: Record<string, number>;
  services: { name: string; kind: string; evidence: string; howTo: string[] }[];
  envVars: { name: string; secret: boolean; publicToBrowser: boolean; documented: boolean; usedIn: string[] }[];
  git: { hasGitignore: boolean; ignoresEnv: boolean; ignoresDependencies: boolean; secretFiles: string[]; advice: string[] };
  database: {
    engine: string | null;
    access: string;
    tables: { name: string; file: string; columns: { name: string; type: string; primaryKey: boolean; references: string | null }[] }[];
    relations: { from: string; to: string; via: string }[];
    objects: { kind: 'EXTENSION' | 'FUNCTION' | 'TRIGGER' | 'POLICY' | 'RLS'; name: string; on: string | null; file: string; about: string }[];
    notes: string[];
  };
  endpoints: { method: string; path: string; file: string; handler: string }[];
  apiCalls: { method: string; url: string; file: string; endpointFile: string | null }[];
  ai: { provider: string; file: string; how: string }[];
  files: { id: string; path: string; layer: string; section: InsightSection; summary: string; uses: string[] }[];
  architecture: {
    tiers: { id: string; label: string; about: string; nodes: { id: string; label: string; path: string | null; kind: string }[] }[];
    edges: { from: string; to: string; kind: 'import' | 'http' | 'sql' | 'fk' | 'external' }[];
  };
  flows: RequestFlow[];
}

export interface RequestFlow {
  id: string;
  feature: string;
  method: string;
  path: string;
  participants: { kind: 'page' | 'api' | 'logic' | 'data' | 'db'; label: string; path: string | null }[];
  steps: { from: number; to: number; label: string; reply: boolean; note: string }[];
}

export interface FileSymbols {
  fileId: string;
  exports: { name: string; kind: 'function' | 'class' | 'const' | 'type' | 'method'; line: number; usedIn: { id: string; path: string; lines: number[] }[] }[];
  dependents: { id: string; path: string }[];
}

export interface AiStatus {
  enabled: boolean;
  provider: 'anthropic' | 'gemini' | null;
  model: string | null;
  dailyLimit: number;
  usedToday: number;
}

export interface AiExplanation {
  text: string;
  provider: string;
  model: string;
  cached: boolean;
  remainingToday: number;
}
