import { commits, dayOf, landedOn, wagons } from './branch.ts';
import { Git, GitError } from './git.ts';
import { violations } from './guard.ts';
import { REFS, type Report } from './land.ts';
import { loadTrain } from './tasks.ts';
import { lintCommit } from '../../scripts/commit-lint.ts';

/**
 * Looks at the result of a run before it is published. Runs in a job that may write to the
 * repository, and therefore reads the work of the tasks but never executes it.
 */
export function inspect(root: string, report: Report): string[] {
  const git = new Git(root);
  const { config, tasks, progress } = loadTrain(root);
  const problems: string[] = [];
  const head = git.resolve(REFS.main);

  if (head) {
    if (!git.try(['merge-base', '--is-ancestor', report.base, head]).ok) {
      problems.push(`The result does not continue ${config.branches.main}`);
    }
    if (git.lines(['rev-list', '--merges', `${report.base}..${head}`]).length > 0) {
      problems.push('There are merge commits in the result');
    }
    const { author } = config;
    const expected = `${author.name} <${author.email}>`;
    const known = new Set(tasks.map(({ id }) => id));
    const landed = commits(git, [`${report.base}..${head}`]);

    for (const commit of landed) {
      const name = commit.sha.slice(0, 7);
      const people = git
        .run(['show', '--no-patch', '--format=%an <%ae>%n%cn <%ce>', commit.sha])
        .split('\n');
      if (people.some((person) => person !== expected)) {
        problems.push(`${name} is not from ${author.name}`);
      }
      const [task, ...more] = commit.tasks;
      if (!task || more.length > 0) problems.push(`${name} has to belong to exactly one task`);
      else if (!known.has(task)) problems.push(`${name}: ${task} is not in the backlog`);
      else if (progress.completed[task]) problems.push(`${name}: ${task} has landed before`);
      problems.push(...lintCommit(commit.message).map((problem) => `${name}: ${problem}`));
      problems.push(
        ...violations(git, [`${commit.sha}^`, commit.sha], config, { landed: true }).map(
          (problem) => `${name}: ${problem}`,
        ),
      );
    }
    const own = landed.flatMap((commit) => commit.tasks);
    if (new Set(own).size !== own.length) problems.push('A task has landed twice');
    const today = landedOn(git, head, dayOf(new Date(), config.timezone), config.timezone);
    if (today > config.dailyMax) problems.push(`${today} tasks in one day are too many`);
  }

  const next = git.resolve(REFS.next);
  if (next && report.next) {
    const start = head ?? report.base;
    if (!git.try(['merge-base', '--is-ancestor', start, next]).ok) {
      problems.push(`The new ${config.branches.next} does not start at ${config.branches.main}`);
    }
    const now = new Set([
      ...wagons(git, start, next).map(({ task }) => task),
      ...commits(git, [`${report.base}..${start}`]).flatMap((commit) => commit.tasks),
      ...git
        .lines(['for-each-ref', '--format=%(refname)', REFS.parked])
        .map((ref) => ref.slice(REFS.parked.length)),
      ...Object.keys(progress.completed),
      ...Object.keys(progress.skipped),
    ]);
    for (const { task } of wagons(git, report.base, report.next)) {
      if (!now.has(task)) problems.push(`${task} got lost`);
    }
  }
  return problems;
}

export type Published = 'nothing' | 'published' | 'main only';

/**
 * Pushes the result, everything at once. When only the other branches are refused, `main` goes
 * alone: the next train skips what has landed, and puts `next` in order.
 */
export function publish(root: string, report: Report, remote = 'origin'): Published {
  const git = new Git(root);
  const { branches } = loadTrain(root).config;
  const head = git.resolve(REFS.main);
  const next = git.resolve(REFS.next);
  const parked = git.lines(['for-each-ref', '--format=%(refname)', REFS.parked]);
  if (!head && !next && parked.length === 0) return 'nothing';

  const problems = inspect(root, report);
  if (problems.length > 0) throw new Error(`Nothing was published:\n${problems.join('\n')}`);

  const main = `${REFS.main}:refs/heads/${branches.main}`;
  const mainLease = `--force-with-lease=refs/heads/${branches.main}:${report.base}`;
  const specs = [
    ...(head ? [main] : []),
    ...(next ? [`${REFS.next}:refs/heads/${branches.next}`] : []),
    ...parked.map((ref) => `${ref}:refs/heads/${branches.parked}${ref.slice(REFS.parked.length)}`),
  ];
  // Somebody may have pushed in the meantime. Their work is never overwritten.
  const leases = [
    ...(head ? [mainLease] : []),
    ...(next ? [`--force-with-lease=refs/heads/${branches.next}:${report.next ?? ''}`] : []),
  ];
  const all = git.try(['push', '--atomic', ...leases, remote, ...specs]);
  if (all.ok) return 'published';
  // Somebody has pushed to `next` in the meantime, or GitHub protects something on it.
  if (head && git.try(['push', mainLease, remote, main]).ok) return 'main only';
  throw new GitError(all.err);
}
