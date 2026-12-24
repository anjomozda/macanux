import type { Git } from './git.ts';
import type { Config, Wagon } from './types.ts';

const FIELD = '\x1f';
const RECORD = '\x1e';
const ATTEMPT = 'Attempt';

export interface Commit {
  sha: string;
  /** ISO date with the time zone it was made in. */
  date: string;
  message: string;
  tasks: string[];
}

/** The commits in a range, oldest first. */
export function commits(git: Git, range: readonly string[]): Commit[] {
  const format = ['%H', '%aI', '%(trailers:key=Task,valueonly,separator=%x2C)', '%B'].join('%x1f');
  return git
    .run(['log', '--reverse', '--topo-order', '--no-merges', `--format=${format}%x1e`, ...range])
    .split(RECORD)
    .map((record) => record.trimStart())
    .filter(Boolean)
    .map((record) => {
      const [sha = '', date = '', tasks = '', message = ''] = record.split(FIELD);
      return {
        sha,
        date,
        message: message.trim(),
        tasks: tasks
          .split(',')
          .map((task) => task.trim())
          .filter(Boolean),
      };
    });
}

const ATTEMPT_LINE = new RegExp(`^${ATTEMPT}: (.+)$`);

/** Takes the train's notes about failed attempts out of a commit message. */
export function splitAttempts(message: string): { message: string; attempts: string[] } {
  const attempts: string[] = [];
  const kept = message.split('\n').filter((line) => {
    const note = ATTEMPT_LINE.exec(line)?.[1];
    if (note) attempts.push(note);
    return !note;
  });
  return { message: kept.join('\n').trim(), attempts };
}

export const withAttempts = (message: string, attempts: readonly string[]): string =>
  [
    message,
    ...attempts.map((note) => `${ATTEMPT}: ${note.replace(/\s+/g, ' ').slice(0, 200)}`),
  ].join('\n');

/** Finished tasks on the `next` branch in the order they were made. */
export function wagons(git: Git, main: string, next: string): Wagon[] {
  return commits(git, [`${main}..${next}`]).flatMap(({ sha, message, tasks }) => {
    const task = tasks[0];
    return task && tasks.length === 1 ? [{ sha, task, ...splitAttempts(message) }] : [];
  });
}

/** Tasks that did not pass and were put on a branch of their own. */
export function parkedTasks(git: Git, { branches }: Config): Set<string> {
  const refs = git.lines([
    'for-each-ref',
    '--format=%(refname)',
    `refs/heads/${branches.parked}`,
    `refs/remotes/origin/${branches.parked}`,
  ]);
  return new Set(refs.map((ref) => ref.slice(ref.lastIndexOf('/') + 1)));
}

export const dayOf = (date: Date, timezone: string): string =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);

/** How many tasks have reached `main` today. */
export function landedOn(git: Git, main: string, day: string, timezone: string): number {
  return commits(git, ['--since=3.days', main]).filter(
    ({ date, tasks }) => tasks.length > 0 && dayOf(new Date(date), timezone) === day,
  ).length;
}
