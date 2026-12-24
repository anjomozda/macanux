/** One piece of work, small enough for a single commit. Lives in `roadmap/backlog/`. */
export interface Task {
  /** `MX-0001`, never reused. */
  id: string;
  /** A sentence for users. It becomes the line in the changelog. */
  title: string;
  description: string;
  category: Category;
  /** 1 comes first, 5 can wait. */
  priority: 1 | 2 | 3 | 4 | 5;
  /** Tasks that have to be completed before this one. */
  dependencies: string[];
  complexity: 'small' | 'medium' | 'large';
  /** What has to be true when it is done. */
  acceptance: string[];
  /** What the tests have to prove. */
  tests: string[];
  /** The milestone it belongs to. */
  version: string;
}

export const CATEGORIES = [
  'system',
  'filesystem',
  'text',
  'utilities',
  'developer',
  'macan',
  'fun',
  'games',
  'terminal',
  'apps',
  'desktop',
  'story',
  'achievements',
  'accessibility',
  'performance',
  'docs',
] as const;

export type Category = (typeof CATEGORIES)[number];

/**
 * - `pending`      waits for other tasks
 * - `ready`        nothing in the way, and nobody has done it yet
 * - `in_progress`  done, and waiting for its day on the `next` branch
 * - `completed`    part of `main`
 * - `failed`       did not pass, several times. Parked until somebody looks at it
 * - `blocked`      waits for a task that failed or was skipped
 * - `skipped`      left out on purpose, with a reason
 */
export const STATUSES = [
  'pending',
  'ready',
  'in_progress',
  'completed',
  'failed',
  'blocked',
  'skipped',
] as const;

export type Status = (typeof STATUSES)[number];

export interface Milestone {
  version: string;
  name: string;
  when: string;
  theme: string;
  goals: string[];
}

/** What has happened to the tasks. Written by the train, never by a task. */
export interface Progress {
  completed: Record<string, { date: string; version: string }>;
  skipped: Record<string, { date: string; reason: string }>;
}

export interface Config {
  /** Where a day begins and ends. */
  timezone: string;
  /** Tasks per day when there is enough to do. */
  dailyTarget: number;
  /** Never more than this, however often the train runs. */
  dailyMax: number;
  /** After this many failures a task is parked. */
  maxAttempts: number;
  /** Below this many days of finished tasks, the train asks for more. */
  lowStockDays: number;
  branches: { main: string; next: string; parked: string };
  author: { name: string; email: string };
  /** The only places a task may change. */
  allowed: string[];
  /** Files the train writes itself. A task may not touch them. */
  generated: string[];
}

export interface Train {
  config: Config;
  milestones: Milestone[];
  tasks: Task[];
  progress: Progress;
}

/** A finished task on the `next` branch. */
export interface Wagon {
  sha: string;
  task: string;
  /** The commit message without the train's own notes. */
  message: string;
  /** Why it did not pass before, oldest first. */
  attempts: string[];
}
