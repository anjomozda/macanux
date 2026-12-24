import { byPriority } from './tasks.ts';
import type { Train, Wagon } from './types.ts';

export interface Choice {
  picked: Wagon[];
  /** Why the others have to wait. */
  waiting: { task: string; reason: string }[];
}

/**
 * Chooses what lands today: the most important tasks first, and never one before the tasks it
 * depends on.
 */
export function pick(
  { tasks, progress }: Pick<Train, 'tasks' | 'progress'>,
  wagons: readonly Wagon[],
  count: number,
): Choice {
  const byId = new Map(tasks.map((task) => [task.id, task]));
  const picked: Wagon[] = [];
  const reasons = new Map<string, string>();
  const done = new Set(Object.keys(progress.completed));
  const candidates: Wagon[] = [];

  for (const wagon of wagons) {
    const { task } = wagon;
    if (done.has(task) || progress.skipped[task]) continue;
    if (!byId.has(task)) reasons.set(task, 'is not in the backlog');
    else if (candidates.some((other) => other.task === task)) {
      reasons.set(task, 'is on the branch twice, only the first one counts');
    } else candidates.push(wagon);
  }
  // The sort is stable, so equal priorities keep the order of the branch.
  candidates.sort((a, b) => byPriority(byId.get(a.task)!, byId.get(b.task)!));

  const missing = ({ task }: Wagon) => byId.get(task)!.dependencies.filter((id) => !done.has(id));
  while (picked.length < count) {
    const next = candidates.find((wagon) => !picked.includes(wagon) && missing(wagon).length === 0);
    if (!next) break;
    picked.push(next);
    done.add(next.task);
  }
  for (const wagon of candidates) {
    if (picked.includes(wagon)) continue;
    const others = missing(wagon);
    reasons.set(
      wagon.task,
      others.length > 0 ? `waits for ${others.join(', ')}` : 'has its turn on another day',
    );
  }
  return { picked, waiting: [...reasons].map(([task, reason]) => ({ task, reason })) };
}

/** How many tasks may land now. */
export function room(
  config: Train['config'],
  landedToday: number,
  wanted: number | undefined,
): number {
  const asked = wanted ?? config.dailyTarget - landedToday;
  return Math.max(0, Math.min(asked, config.dailyMax - landedToday));
}
