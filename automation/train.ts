/**
 * The train brings finished tasks from the `next` branch to `main`, a few every day.
 *
 *   npm run train -- help
 *
 * docs/AUTOMATION.md explains how it works and how to stop it.
 */
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { runSteps, STEPS, tool, type Step } from '../scripts/check.ts';
import { dayOf, landedOn, parkedTasks, splitAttempts, wagons } from './engine/branch.ts';
import { Git } from './engine/git.ts';
import { land, newest, REFS, type Report } from './engine/land.ts';
import { publish } from './engine/publish.ts';
import { daysLeft, needsAttention, summary } from './engine/report.ts';
import { byPriority, loadTrain, nextId, statuses, validate, workable } from './engine/tasks.ts';
import { STATUSES, type Status, type Task, type Train } from './engine/types.ts';

const HELP = `Usage: npm run train -- <command>

  status                 how far everything is
  validate               look for mistakes in the backlog
  next [count]           what to work on now, with everything there is to know
  show <task>            one task
  list [status]          all of them
  add                    a new task, see "add --help"
  skip <task> <reason>   leave a task out for good
  retry <task>           give a parked task another chance

  land [--count n]       check finished tasks and put them on top of main, without pushing
  publish                push what "land" has prepared
`;

const root = process.cwd();
const git = new Git(root);
const print = (text = '') => console.log(text);

/** Where the workflow hands the result of one job to the next. */
const HANDOVER = 'train';
const BUNDLE = 'train.bundle';

class Mistake extends Error {}

interface State {
  train: Train;
  status: Map<string, Status>;
  stock: number;
  today: number;
}

function look(): State {
  const train = loadTrain(root);
  const { config } = train;
  const main = newest(git, config.branches.main);
  const next = newest(git, config.branches.next);
  const waiting = main && next ? wagons(git, main, next) : [];
  const open = new Set(
    waiting.map(({ task }) => task).filter((task) => !train.progress.completed[task]),
  );
  const status = statuses(train, open, parkedTasks(git, config));
  const day = dayOf(new Date(), config.timezone);
  return {
    train,
    status,
    stock: open.size,
    today: main ? landedOn(git, main, day, config.timezone) : 0,
  };
}

const MEANING: Record<Status, string> = {
  completed: 'part of main',
  in_progress: 'finished, waiting for its day',
  ready: 'can be started',
  pending: 'waits for other tasks',
  blocked: 'waits for something that failed or was skipped',
  failed: 'parked, somebody has to look at it',
  skipped: 'left out on purpose',
};

function status(): void {
  const { train, status, stock, today } = look();
  const { config, tasks } = train;
  const count = (wanted: Status) => [...status.values()].filter((each) => each === wanted).length;
  print(`${tasks.length} tasks\n`);
  for (const each of [
    'completed',
    'in_progress',
    'ready',
    'pending',
    'blocked',
    'failed',
    'skipped',
  ] as const) {
    print(
      `  ${each.replace('_', ' ').padEnd(12)} ${String(count(each)).padStart(4)}   ${MEANING[each]}`,
    );
  }
  print(`\nToday ${today} of ${config.dailyTarget} have landed.`);
  print(`There is finished work for ${daysLeft(stock, config)} days.`);
  const coming = workable(train, status).slice(0, 5);
  if (coming.length > 0)
    print(`\nTo do next:\n${coming.map((task) => `  ${line(task)}`).join('\n')}`);
}

const line = ({ id, title, version }: Task) => `${id}  ${version}  ${title}`;

function describe(task: Task, status: Status | undefined): string {
  const list = (items: readonly string[]) => items.map((item) => `  - ${item}`);
  return [
    `${task.id}  ${task.title}`,
    `${task.version}, ${task.category}, priority ${task.priority}, ${task.complexity}, ${status ?? 'unknown'}`,
    '',
    task.description,
    '',
    'Done when:',
    ...list(task.acceptance),
    'Tests prove that:',
    ...list(task.tests),
    ...(task.dependencies.length > 0 ? [`Builds on ${task.dependencies.join(', ')}`] : []),
    '',
  ].join('\n');
}

function check(): void {
  const train = loadTrain(root);
  const problems = validate(train);
  if (problems.length > 0) throw new Mistake(problems.join('\n'));
  print(`${train.tasks.length} tasks, no mistakes`);
}

const find = (train: Train, id: string | undefined): Task => {
  const task = train.tasks.find((each) => each.id === id?.toUpperCase());
  if (!task) throw new Mistake(`There is no task ${id ?? 'without a name'}`);
  return task;
};

const saveProgress = ({ progress }: Train) =>
  writeFileSync(path.join(root, 'roadmap/progress.json'), `${JSON.stringify(progress, null, 2)}\n`);

const ADD_HELP = `Usage: npm run train -- add --version 0.3.0 --category utilities --title "..." \\
  --description "..." --accept "..." --test "..." [--priority 3] [--size small] [--after MX-0001]

--accept, --test and --after can be repeated. The title becomes the line in the changelog.
`;

function add(args: string[]): void {
  const { values } = parseArgs({
    args,
    options: {
      help: { type: 'boolean' },
      title: { type: 'string' },
      description: { type: 'string' },
      category: { type: 'string' },
      version: { type: 'string' },
      priority: { type: 'string', default: '3' },
      size: { type: 'string', default: 'small' },
      after: { type: 'string', multiple: true, default: [] },
      accept: { type: 'string', multiple: true, default: [] },
      test: { type: 'string', multiple: true, default: [] },
    },
  });
  if (values.help) return print(ADD_HELP);
  const train = loadTrain(root);
  const task = {
    id: nextId(train.tasks),
    title: values.title ?? '',
    description: values.description ?? '',
    category: values.category ?? '',
    priority: Number(values.priority),
    dependencies: values.after,
    complexity: values.size,
    acceptance: values.accept,
    tests: values.test,
    version: values.version ?? '',
  } as Task;
  const problems = validate({ ...train, tasks: [...train.tasks, task] });
  if (problems.length > 0) throw new Mistake(`${problems.join('\n')}\n\n${ADD_HELP}`);
  const file = path.join(root, `roadmap/backlog/${task.version}.json`);
  const own = train.tasks.filter(({ version }) => version === task.version);
  writeFileSync(file, `${JSON.stringify([...own, task], null, 2)}\n`);
  print(`Added ${line(task)}`);
}

function skip([id, ...words]: string[]): void {
  const train = loadTrain(root);
  const task = find(train, id);
  const reason = words.join(' ');
  if (!reason) throw new Mistake('Somebody will want to know why. Please add a reason');
  if (train.progress.completed[task.id]) throw new Mistake(`${task.id} is completed already`);
  train.progress.skipped[task.id] = { date: dayOf(new Date(), train.config.timezone), reason };
  saveProgress(train);
  print(`${task.id} is left out from now on. Commit roadmap/progress.json to make it official.`);
}

/** Puts the commit of a parked task back on `next`, without the notes about its failures. */
function retry([id]: string[]): void {
  const train = loadTrain(root);
  const { branches } = train.config;
  const task = find(train, id);
  const parked = newest(git, `${branches.parked}${task.id}`);
  if (!parked) throw new Mistake(`${task.id} is not parked`);
  if (git.run(['status', '--porcelain'])) throw new Mistake('Please commit your own work first');
  const back = git.run(['rev-parse', '--abbrev-ref', 'HEAD']);
  const next = newest(git, branches.next) ?? newest(git, branches.main)!;
  git.run(['switch', '--quiet', '-C', branches.next, next]);
  const picked = git.try(['cherry-pick', parked]);
  if (!picked.ok) {
    throw new Mistake(
      `It does not fit any more. You are on ${branches.next} now: resolve the conflicts, run\n` +
        `"git cherry-pick --continue", then push ${branches.next} and delete ${branches.parked}${task.id}.`,
    );
  }
  const { message } = splitAttempts(git.run(['log', '-1', '--format=%B']));
  git.run(['commit', '--amend', '--quiet', '--no-verify', '--file=-'], { input: message });
  git.run(['switch', '--quiet', back]);
  print(`${task.id} is on ${branches.next} again. Now push it, and delete the parked branch:`);
  print(`  git push origin ${branches.next}`);
  print(`  git push origin --delete ${branches.parked}${task.id}`);
}

/** What a task has to pass by itself. The documentation is written by the train. */
const TASK_STEPS = STEPS.filter(({ name }) => !['docs', 'backlog'].includes(name));
const BROWSER_STEP: Step = {
  name: 'e2e',
  run: [tool('@playwright/test/cli.js'), 'test'],
};

async function passes(steps: readonly Step[], directory: string): Promise<string | undefined> {
  const outcomes = await runSteps(steps, directory);
  const failed = outcomes.filter(({ ok }) => !ok);
  for (const { name, output } of failed) print(`\n--- ${name}\n${output}\n---\n`);
  if (failed.length === 0) return undefined;
  return failed
    .map(({ name, output }) => {
      const lines = output.split('\n').map((each) => each.trim());
      const telling = lines.find((each) => /FAIL|error|✖/i.test(each)) ?? lines.at(-1) ?? '';
      return `${name}: ${telling.slice(0, 160)}`;
    })
    .join('; ');
}

const output = (name: string, value: string | number | boolean) => {
  const file = process.env['GITHUB_OUTPUT'];
  if (file) appendFileSync(file, `${name}=${value}\n`);
};

async function landCommand(args: string[]): Promise<void> {
  const { values } = parseArgs({
    args,
    options: {
      count: { type: 'string' },
      out: { type: 'string' },
      'no-browser': { type: 'boolean' },
    },
  });
  const count = values.count ? Number(values.count) : undefined;
  if (count !== undefined && !(Number.isInteger(count) && count >= 0)) {
    throw new Mistake('--count has to be a whole number');
  }
  const report = await land({
    root,
    count,
    check: (directory) => passes(TASK_STEPS, directory),
    checkAll: async (directory) =>
      values['no-browser'] ? undefined : passes([BROWSER_STEP], directory),
    generate: async (directory) => {
      const [outcome] = await runSteps([{ name: 'docs', run: ['scripts/docs.ts'] }], directory);
      if (!outcome?.ok) throw new Error(outcome?.output.split('\n').at(-1) ?? 'it did not run');
    },
    log: print,
  });
  const { config } = loadTrain(root);
  const text = summary(report, config);
  print(`\n${text}`);
  const page = process.env['GITHUB_STEP_SUMMARY'];
  if (page) appendFileSync(page, text);

  const refs = git.lines(['for-each-ref', '--format=%(refname)', 'refs/train/']);
  output('changed', refs.length > 0);
  if (!values.out) return;
  mkdirSync(values.out, { recursive: true });
  writeFileSync(path.join(values.out, 'report.json'), `${JSON.stringify(report, null, 2)}\n`);
  writeFileSync(path.join(values.out, 'summary.md'), text);
  if (refs.length > 0) {
    // Whatever the server has does not need to travel.
    const known = [report.base, report.next].flatMap((sha) => (sha ? [`^${sha}`] : []));
    const file = path.resolve(values.out, BUNDLE);
    const fresh = refs.filter((ref) => git.run(['rev-list', '--count', ref, ...known]) !== '0');
    if (fresh.length > 0) git.run(['bundle', 'create', '--quiet', file, ...fresh, ...known]);
    writeFileSync(
      path.join(values.out, 'refs.json'),
      JSON.stringify(Object.fromEntries(refs.map((ref) => [ref, git.resolve(ref)]))),
    );
  }
}

function publishCommand(args: string[]): void {
  const { values } = parseArgs({ args, options: { from: { type: 'string', default: HANDOVER } } });
  const file = (name: string) => path.resolve(values.from, name);
  const report = JSON.parse(readFileSync(file('report.json'), 'utf8')) as Report;
  const refs = JSON.parse(readFileSync(file('refs.json'), 'utf8')) as Record<string, string>;
  const bundle = git.try(['bundle', 'list-heads', file(BUNDLE)]);
  if (bundle.ok) git.run(['fetch', '--quiet', file(BUNDLE), '+refs/train/*:refs/train/*']);
  for (const [ref, sha] of Object.entries(refs)) {
    if (!ref.startsWith('refs/train/')) throw new Mistake(`${ref} has no business here`);
    git.run(['update-ref', ref, sha]);
  }
  const result = publish(root, report);
  const { config } = loadTrain(root);
  print(result === 'nothing' ? 'Nothing to publish' : `Published ${report.landed.length} tasks`);
  if (result === 'main only') {
    print(
      `::warning::The branch ${config.branches.next} could not be updated. The next run tries again.`,
    );
  }
  output('landed', git.resolve(REFS.main) ? report.landed.length : 0);
  output('attention', needsAttention(report, config));
}

const [command = 'help', ...rest] = process.argv.slice(2);
try {
  switch (command) {
    case 'status':
      status();
      break;
    case 'validate':
      check();
      break;
    case 'next': {
      const { train, status } = look();
      const tasks = workable(train, status).slice(0, Number(rest[0] ?? 1));
      print(tasks.map((task) => describe(task, status.get(task.id))).join('\n'));
      if (tasks.length === 0) print('Nothing to do. The cat approves.');
      break;
    }
    case 'show': {
      const { train, status } = look();
      const task = find(train, rest[0]);
      print(describe(task, status.get(task.id)));
      break;
    }
    case 'list': {
      const { train, status } = look();
      const wanted = rest[0];
      if (wanted && !(STATUSES as readonly string[]).includes(wanted)) {
        throw new Mistake(`A status is one of: ${STATUSES.join(', ')}`);
      }
      for (const task of [...train.tasks].sort(byPriority)) {
        const own = status.get(task.id)!;
        if (!wanted || own === wanted) print(`${own.padEnd(12)} ${line(task)}`);
      }
      break;
    }
    case 'add':
      add(rest);
      break;
    case 'skip':
      skip(rest);
      break;
    case 'retry':
      retry(rest);
      break;
    case 'land':
      await landCommand(rest);
      break;
    case 'publish':
      publishCommand(rest);
      break;
    case 'help':
    case '--help':
      print(HELP);
      break;
    default:
      throw new Mistake(`There is no command "${command}".\n\n${HELP}`);
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
