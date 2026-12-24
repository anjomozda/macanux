import { mkdtempSync, readFileSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  commits,
  dayOf,
  landedOn,
  parkedTasks,
  splitAttempts,
  wagons,
  withAttempts,
} from './branch.ts';
import { addEntry, headingFor } from './changelog.ts';
import { Git } from './git.ts';
import { violations } from './guard.ts';
import { pick, room } from './pick.ts';
import { loadTrain, validate } from './tasks.ts';
import type { Train, Wagon } from './types.ts';

/** Where the result waits until it is published. */
export const REFS = {
  main: 'refs/train/main',
  next: 'refs/train/next',
  parked: 'refs/train/parked/',
} as const;

/** Looks at a directory with the finished work. Returns what is wrong, or nothing. */
export type Check = (directory: string) => Promise<string | undefined>;

export interface LandOptions {
  /** A checkout with its dependencies installed. It is not changed. */
  root: string;
  /** How many tasks somebody asked for. Without it, whatever is missing for today. */
  count?: number | undefined;
  /** Runs for every task on its own. */
  check: Check;
  /** Runs once for all of them together, because it takes long. */
  checkAll: Check;
  /** Writes the files that are generated from the code. */
  generate: (directory: string) => Promise<void>;
  log?: (line: string) => void;
}

export interface Report {
  day: string;
  /** Where `main` and `next` were when the run began. */
  base: string;
  next?: string | undefined;
  landed: { task: string; title: string }[];
  failed: { task: string; reason: string; parked: boolean }[];
  waiting: { task: string; reason: string }[];
  /** Finished tasks that are left for the coming days. */
  stock: number;
  /** Why nothing landed. */
  reason?: string | undefined;
}

/** The newest state of a branch: the one on the server, if there is a server. */
export const newest = (git: Git, branch: string): string | undefined =>
  git.resolve(`refs/remotes/origin/${branch}`) ?? git.resolve(`refs/heads/${branch}`);

const write = (file: string, content: string) => writeFileSync(file, content, 'utf8');

/**
 * Takes finished tasks from the `next` branch, checks each of them on top of `main`, and turns
 * the ones that pass into one commit each. Nothing is pushed. The result waits in `REFS`.
 */
export async function land(options: LandOptions): Promise<Report> {
  const { root, check, checkAll, log = () => {} } = options;
  const git = new Git(root);
  const { config } = loadTrain(root);
  const { main, next } = config.branches;
  const base = newest(git, main);
  if (!base) throw new Error(`There is no branch called ${main}`);
  for (const ref of git.lines(['for-each-ref', '--format=%(refname)', 'refs/train/'])) {
    git.run(['update-ref', '-d', ref]);
  }

  const day = dayOf(new Date(), config.timezone);
  const report: Report = { day, base, landed: [], failed: [], waiting: [], stock: 0 };
  const tip = newest(git, next);
  if (!tip) return { ...report, reason: `There is no ${next} branch, so nothing is ready` };
  report.next = tip;

  const before = landedOn(git, base, day, config.timezone);
  const quota = room(config, before, options.count);
  const batch = openBatch(git, root, base);
  try {
    const train = loadTrain(batch.git.cwd);
    const problems = validate(train);
    if (problems.length > 0) throw new Error(`The backlog has mistakes:\n${problems.join('\n')}`);

    const all = wagons(git, base, tip);
    const failed = new Map<string, string>();
    const landed: { wagon: Wagon; before: string }[] = [];
    let broken: string | undefined;
    let mainIsFine = false;

    while (landed.length < quota) {
      const open = all.filter(({ task }) => !failed.has(task));
      const wagon = pick(train, open, 1).picked[0];
      if (!wagon) break;
      const start = batch.git.run(['rev-parse', 'HEAD']);
      log(`${wagon.task} ...`);
      const reason = await couple(batch.git, train, wagon, options, day);
      if (!reason) {
        landed.push({ wagon, before: start });
        log(`${wagon.task} passed`);
        continue;
      }
      batch.reset(start);
      train.progress = loadTrain(batch.git.cwd).progress;
      // Before a task gets the blame, `main` has to pass the same checks.
      if (!mainIsFine) {
        broken = await check(batch.git.cwd);
        if (broken) break;
        mainIsFine = true;
      }
      failed.set(wagon.task, reason);
      log(`${wagon.task} failed: ${reason}`);
    }

    if (landed.length > 0) {
      let reason = await checkAll(batch.git.cwd);
      while (reason && landed.length > 0) {
        const last = landed.pop()!;
        batch.reset(last.before);
        const without = await checkAll(batch.git.cwd);
        // It works without this one, so this is the one to blame.
        if (!without) failed.set(last.wagon.task, reason);
        reason = without;
      }
      broken = reason;
      train.progress = loadTrain(batch.git.cwd).progress;
    }
    if (broken) {
      return { ...report, reason: `${main} does not pass its own checks: ${broken}` };
    }

    const head = batch.git.run(['rev-parse', 'HEAD']);
    const titles = new Map(train.tasks.map(({ id, title }) => [id, title]));
    report.landed = landed.map(({ wagon: { task } }) => ({ task, title: titles.get(task)! }));
    report.waiting = pick(
      train,
      all.filter(({ task }) => !failed.has(task)),
      0,
    ).waiting;
    if (report.landed.length > 0) git.run(['update-ref', REFS.main, head]);

    const rest = await rebuild(git, batch.git, train, { base, tip, failed });
    report.failed = rest.failed;
    report.stock = rest.stock;
    if (report.landed.length === 0) {
      report.reason =
        quota === 0
          ? `${before} ${before === 1 ? 'task has' : 'tasks have'} landed today, which is enough`
          : failed.size > 0
            ? 'No finished task has passed the checks'
            : 'No finished task is ready to land';
    }
    return report;
  } finally {
    batch.close();
  }
}

/** Puts one task on top of the batch. Returns why it cannot stay there, or nothing. */
async function couple(
  batch: Git,
  train: Train,
  wagon: Wagon,
  { check, generate }: LandOptions,
  day: string,
): Promise<string | undefined> {
  const { config, progress, tasks } = train;
  const forbidden = violations(batch, [`${wagon.sha}^`, wagon.sha], config);
  if (forbidden.length > 0) return forbidden.join('; ');

  if (!batch.try(['cherry-pick', '--no-commit', wagon.sha]).ok) return conflictIn(batch);
  if (batch.try(['diff', '--cached', '--quiet']).ok) return 'It changes nothing';

  const task = tasks.find(({ id }) => id === wagon.task)!;
  const file = (name: string) => path.join(batch.cwd, name);
  progress.completed[task.id] = { date: day, version: task.version };
  write(file('roadmap/progress.json'), `${JSON.stringify(progress, null, 2)}\n`);
  const heading = headingFor(wagon.message);
  if (heading) {
    const changelog = file('CHANGELOG.md');
    write(changelog, addEntry(readFileSync(changelog, 'utf8'), heading, `${task.title}.`));
  }
  try {
    await generate(batch.cwd);
  } catch (error) {
    return `documentation: ${error instanceof Error ? error.message : String(error)}`;
  }
  const reason = await check(batch.cwd);
  if (reason) return reason;

  batch.run(['add', '--', ...batch.lines(['ls-files', '--', ...config.generated])]);
  batch.run(['commit', '--quiet', '--no-verify', '--no-gpg-sign', '--file=-'], {
    input: wagon.message,
    env: identity(config),
  });
  return undefined;
}

const identity = ({ author }: Train['config']): Record<string, string> => ({
  GIT_AUTHOR_NAME: author.name,
  GIT_AUTHOR_EMAIL: author.email,
  GIT_COMMITTER_NAME: author.name,
  GIT_COMMITTER_EMAIL: author.email,
});

const conflictIn = (git: Git): string => {
  const files = git.lines(['diff', '--name-only', '--diff-filter=U']);
  return `It conflicts with newer changes in ${files.join(', ') || 'files that are gone'}`;
};

/**
 * Puts everything that has not landed on top of the new `main`. Tasks that failed carry a
 * note, and after too many of those they move to a branch of their own.
 */
async function rebuild(
  git: Git,
  batch: Git,
  { config, progress }: Train,
  { base, tip, failed }: { base: string; tip: string; failed: ReadonlyMap<string, string> },
): Promise<{ failed: Report['failed']; stock: number }> {
  const result: Report['failed'] = [];
  const already = parkedTasks(git, config);
  const start = batch.run(['rev-parse', 'HEAD']);
  const seen = new Set<string>();
  let stock = 0;

  for (const { sha, tasks, message } of commits(git, [`${base}..${tip}`])) {
    const task = tasks.length === 1 ? tasks[0]! : undefined;
    if (task && (progress.completed[task] ?? progress.skipped[task] ?? seen.has(task))) continue;
    if (task) seen.add(task);
    const { message: clean, attempts } = splitAttempts(message);
    const reason = task && failed.get(task);
    if (reason) attempts.push(reason);

    const picked = batch.try(['cherry-pick', '--allow-empty', '--keep-redundant-commits', sha], {
      env: committer(config),
    });
    const conflict = picked.ok ? undefined : conflictIn(batch);
    if (conflict) batch.run(['cherry-pick', '--abort']);

    if (task && (conflict || attempts.length >= config.maxAttempts)) {
      if (conflict) attempts.push(conflict);
      if (!conflict) batch.run(['reset', '--hard', '--quiet', 'HEAD~1']);
      if (!already.has(task)) git.run(['update-ref', `${REFS.parked}${task}`, sha]);
      result.push({ task, reason: conflict ?? reason ?? attempts.at(-1)!, parked: true });
      continue;
    }
    if (conflict) throw new Error(`${sha.slice(0, 7)} belongs to no task and conflicts with main`);
    if (reason) {
      batch.run(['commit', '--amend', '--quiet', '--no-verify', '--no-gpg-sign', '--file=-'], {
        input: withAttempts(clean, attempts),
        env: committer(config),
      });
      result.push({ task: task, reason, parked: false });
    }
    if (task) stock += 1;
  }

  const end = batch.run(['rev-parse', 'HEAD']);
  const moved = start !== base || result.length > 0;
  if (moved) git.run(['update-ref', REFS.next, end]);
  return { failed: result, stock };
}

const committer = ({ author }: Train['config']): Record<string, string> => ({
  GIT_COMMITTER_NAME: author.name,
  GIT_COMMITTER_EMAIL: author.email,
});

/** A second checkout next to the first one, with the same installed packages. */
function openBatch(git: Git, root: string, commit: string) {
  const parent = mkdtempSync(path.join(tmpdir(), 'macanux-train-'));
  const directory = path.join(parent, 'batch');
  const packages = path.join(parent, 'node_modules');
  // Node looks for packages in the directories above as well. Inside of the checkout, the link
  // could be mistaken for a part of a task.
  symlinkSync(path.join(root, 'node_modules'), packages, 'junction');
  git.run(['worktree', 'add', '--quiet', '--detach', directory, commit]);
  const batch = new Git(directory);
  return {
    git: batch,
    reset(sha: string) {
      batch.try(['cherry-pick', '--abort']);
      batch.run(['reset', '--hard', '--quiet', sha]);
      batch.run(['clean', '-fd', '--quiet']);
    },
    close() {
      git.try(['worktree', 'remove', '--force', directory]);
      unlinkSync(packages);
      rmSync(parent, { recursive: true, force: true });
      git.try(['worktree', 'prune']);
    },
  };
}
