import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import {
  CATEGORIES,
  type Config,
  type Milestone,
  type Progress,
  type Status,
  type Task,
  type Train,
} from './types.ts';

const json = (file: string): unknown => {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch (error) {
    throw new Error(`${file}: ${error instanceof Error ? error.message : String(error)}`, {
      cause: error,
    });
  }
};

/** Reads configuration, milestones, backlog and progress from a checkout. */
export function loadTrain(root: string): Train {
  const backlog = path.join(root, 'roadmap/backlog');
  return {
    config: json(path.join(root, 'automation/config.json')) as Config,
    milestones: json(path.join(root, 'roadmap/milestones.json')) as Milestone[],
    progress: json(path.join(root, 'roadmap/progress.json')) as Progress,
    tasks: readdirSync(backlog)
      .filter((file) => file.endsWith('.json'))
      .sort()
      .flatMap((file) => json(path.join(backlog, file)) as Task[]),
  };
}

const FIELDS: Record<keyof Task, (value: unknown) => boolean> = {
  id: (value) => typeof value === 'string' && /^MX-\d{4}$/.test(value),
  title: (value) => typeof value === 'string' && value.length >= 8 && !/[.\s]$/.test(value),
  description: (value) => typeof value === 'string' && value.length >= 40,
  category: (value) => (CATEGORIES as readonly unknown[]).includes(value),
  priority: (value) => typeof value === 'number' && [1, 2, 3, 4, 5].includes(value),
  dependencies: (value) => isTexts(value),
  complexity: (value) => ['small', 'medium', 'large'].includes(value as string),
  acceptance: (value) => isTexts(value) && value.length > 0,
  tests: (value) => isTexts(value) && value.length > 0,
  version: (value) => typeof value === 'string' && /^\d+\.\d+\.\d+$/.test(value),
};

const isTexts = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string' && item !== '');

/** Everything that is wrong with the backlog. An empty list means the train can use it. */
export function validate({ tasks, milestones, progress, config }: Train): string[] {
  const problems: string[] = [];
  const known = new Map<string, Task>();
  const titles = new Map<string, string>();
  const versions = new Set(milestones.map(({ version }) => version));

  for (const task of tasks) {
    const name = String(task.id);
    for (const [field, valid] of Object.entries(FIELDS)) {
      if (!valid(task[field as keyof Task])) problems.push(`${name}: "${field}" is not valid`);
    }
    for (const field of Object.keys(task)) {
      if (!Object.hasOwn(FIELDS, field)) problems.push(`${name}: "${field}" is not a known field`);
    }
    if (known.has(task.id)) problems.push(`${name}: this id is used twice`);
    known.set(task.id, task);

    const title = String(task.title).toLowerCase();
    const twin = titles.get(title);
    if (twin) problems.push(`${name}: has the same title as ${twin}`);
    titles.set(title, name);
    if (!versions.has(task.version)) problems.push(`${name}: there is no ${task.version}`);
  }

  for (const { id, dependencies } of tasks) {
    for (const other of dependencies) {
      if (!known.has(other)) problems.push(`${id}: depends on ${other}, which does not exist`);
    }
  }
  const circle = findCircle(known);
  if (circle) problems.push(`Tasks wait for each other: ${circle.join(' -> ')}`);

  for (const id of [...Object.keys(progress.completed), ...Object.keys(progress.skipped)]) {
    if (!known.has(id)) problems.push(`progress.json: ${id} is not in the backlog`);
  }
  if (config.dailyTarget > config.dailyMax) {
    problems.push('config.json: dailyTarget is larger than dailyMax');
  }
  return problems;
}

/** Tasks that wait for each other forever, or nothing. */
function findCircle(tasks: ReadonlyMap<string, Task>): string[] | undefined {
  const done = new Set<string>();
  const trail: string[] = [];
  const visit = (id: string): string[] | undefined => {
    if (done.has(id)) return undefined;
    const seen = trail.indexOf(id);
    if (seen !== -1) return [...trail.slice(seen), id];
    trail.push(id);
    for (const other of tasks.get(id)?.dependencies ?? []) {
      const circle = visit(other);
      if (circle) return circle;
    }
    trail.pop();
    done.add(id);
    return undefined;
  };
  for (const id of tasks.keys()) {
    const circle = visit(id);
    if (circle) return circle;
  }
  return undefined;
}

/** Works out the status of every task from what has happened so far. */
export function statuses(
  { tasks, progress }: Pick<Train, 'tasks' | 'progress'>,
  waiting: ReadonlySet<string> = new Set(),
  parked: ReadonlySet<string> = new Set(),
): Map<string, Status> {
  const byId = new Map(tasks.map((task) => [task.id, task]));
  const known = new Map<string, Status>();
  const statusOf = (id: string): Status => {
    const cached = known.get(id);
    if (cached) return cached;
    const task = byId.get(id);
    let status: Status;
    if (progress.completed[id]) status = 'completed';
    else if (progress.skipped[id] || !task) status = 'skipped';
    else if (parked.has(id)) status = 'failed';
    else if (waiting.has(id)) status = 'in_progress';
    else {
      const others = task.dependencies.map(statusOf);
      if (others.some((other) => ['failed', 'skipped', 'blocked'].includes(other))) {
        status = 'blocked';
      } else status = others.every((other) => other === 'completed') ? 'ready' : 'pending';
    }
    known.set(id, status);
    return status;
  };
  for (const { id } of tasks) statusOf(id);
  return known;
}

export const byPriority = (a: Task, b: Task): number =>
  a.priority - b.priority || a.id.localeCompare(b.id);

/**
 * What somebody could work on now. A task that only waits for tasks on the `next` branch
 * counts as well, because work on it starts from there.
 */
export function workable(train: Train, status: ReadonlyMap<string, Status>): Task[] {
  return train.tasks
    .filter(({ id, dependencies }) => {
      const own = status.get(id);
      if (own === 'ready') return true;
      const reachable = (other: string) =>
        ['completed', 'in_progress'].includes(status.get(other) ?? '');
      return own === 'pending' && dependencies.every(reachable);
    })
    .sort(byPriority);
}

export const nextId = (tasks: readonly Task[]): string => {
  const highest = Math.max(0, ...tasks.map(({ id }) => Number(id.slice(3))));
  return `MX-${String(highest + 1).padStart(4, '0')}`;
};
