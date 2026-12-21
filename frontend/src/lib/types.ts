// Types mirror the Spring Boot DTOs (records) one-to-one.

export type Role = 'USER' | 'ADMIN';

export interface User {
  id: string;
  email: string;
  displayName: string;
  role: Role;
  enabled: boolean;
  createdAt: string;
  /** false = signs in with Google or GitHub only, until a password is set in Settings */
  hasPassword: boolean;
  googleLinked: boolean;
  githubLinked: boolean;
  /** "face:42" (drawn by the site), a data:image/... picture, or null */
  avatar: string | null;
}

export interface AuthResponse {
  accessToken: string;
  tokenType: string;
  expiresIn: number;
  user: User;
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
  stack: 'SPRING' | 'JAVA' | 'NEXTJS' | 'NODE' | 'REACT' | 'WEB' | 'OTHER';
  stackLabel: string;
  /** You imported it, so you may delete and share it. */
  owned: boolean;
  /** Name of the friend who shared it with you. */
  sharedBy: string | null;
  sourceUrl: string | null;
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
  story: Story;
}

export interface RequestFlow {
  id: string;
  /** What a person would call it, e.g. "Add a new task". */
  title: string;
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

// ---------------------------------------------------------------- the project as a story
export interface StoryStage {
  id: string;
  nickname: string;
  technology: string;
  thinking: string;
  techJob: string;
  receives: string;
  handsOver: string;
  without: string;
  fileCount: number;
  parts: { name: string; path: string | null; about: string }[];
}

export interface Story {
  oneLine: string;
  stages: StoryStage[];
  helpers: StoryStage[];
  technologies: { name: string; category: string; what: string; job: string; without: string; evidence: string; stage: string | null }[];
  fixes: { symptom: string; meaning: string; look: string[]; steps: string[] }[];
}

// ---------------------------------------------------------------- search, compare, share
export interface SearchResult {
  files: number;
  matches: number;
  cut: boolean;
  results: { id: string; path: string; layerLabel: string; total: number; matches: { line: number; text: string }[] }[];
}

export interface Comparison {
  beforeName: string;
  afterName: string;
  same: number;
  linesAdded: number;
  linesRemoved: number;
  changes: { path: string; change: 'ADDED' | 'REMOVED' | 'CHANGED'; layerLabel: string; added: number; removed: number }[];
}

export interface FileDiff {
  path: string;
  lines: { type: 'SAME' | 'ADDED' | 'REMOVED'; before: number | null; after: number | null; text: string }[];
}

export interface ShareState {
  token: string | null;
  readers: string[];
}

// ---------------------------------------------------------------- planner and activity
export interface Subtask {
  title: string;
  done: boolean;
}

export interface PlannerTask {
  id: number;
  title: string;
  notes: string | null;
  link: string | null;
  /** yyyy-mm-dd */
  dueDate: string;
  /** hh:mm:ss */
  dueTime: string | null;
  doneAt: string | null;
  subtasks: Subtask[];
}

export type PlannerTaskInput = Omit<PlannerTask, 'id' | 'doneAt'>;

export interface ActivityEvent {
  kind: 'VISIT' | 'TOPIC' | 'IMPORT' | 'TASK';
  section: string;
  detail: string | null;
  at: string;
}

export interface ActivityDashboard {
  activePerDay: { day: string; people: number }[];
  sections: { section: string; visits: number; people: number }[];
  people: {
    id: string; displayName: string; email: string; joined: string; lastSeen: string | null; visitsLast7Days: number;
    projects: number; tasksDone: number; lastSection: string | null;
  }[];
}

/** The public part of a LeetCode profile. */
/** The owner of the site, as they describe themselves. Empty parts are not shown. */
export interface ContactProfile {
  name: string | null;
  headline: string | null;
  about: string | null;
  email: string | null;
  github: string | null;
  linkedin: string | null;
  website: string | null;
}

export interface ContactMessage {
  id: number;
  name: string;
  email: string;
  message: string;
  createdAt: string;
  read: boolean;
}

export interface LeetCodeProfile {
  username: string;
  solved: number;
  easy: number;
  medium: number;
  hard: number;
  /** These three are null when the owner hides the calendar. */
  streak: number | null;
  activeDays: number | null;
  /** submissions per day, yyyy-mm-dd (UTC) */
  days: Record<string, number> | null;
  recent: { title: string; slug: string; at: string }[];
  readAt: string;
}
