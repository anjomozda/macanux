import { describe, expect, it } from 'vitest';
import { addEntry, headingFor } from '../engine/changelog.ts';
import { pick, room } from '../engine/pick.ts';
import { renderProgress } from '../engine/progress.ts';
import { nextId, statuses, validate, workable } from '../engine/tasks.ts';
import type { Config, Progress, Task, Train, Wagon } from '../engine/types.ts';
import { task } from './yard.ts';

const CONFIG = { dailyTarget: 5, dailyMax: 7 } as Config;
const MILESTONE = { version: '0.2.0', name: 'Second Life', when: 'January', theme: '', goals: [] };

const train = (tasks: Task[], progress: Partial<Progress> = {}): Train => ({
  config: CONFIG,
  milestones: [MILESTONE],
  tasks,
  progress: { completed: {}, skipped: {}, ...progress },
});
const done = (...numbers: number[]): Partial<Progress> => ({
  completed: Object.fromEntries(
    numbers.map((number) => [task(number).id, { date: '2027-01-01', version: '0.2.0' }]),
  ),
});
const wagon = (number: number): Wagon => ({
  sha: String(number),
  task: task(number).id,
  message: '',
  attempts: [],
});

describe('validate', () => {
  it('accepts a good backlog', () => {
    expect(validate(train([task(1), task(2, { dependencies: ['MX-0001'] })]))).toEqual([]);
  });

  it.each<[string, Task[], string]>([
    ['ids that are used twice', [task(1), task(1, { title: 'Another title' })], 'used twice'],
    ['titles that are used twice', [task(1), task(2, { title: task(1).title })], 'same title'],
    ['unknown dependencies', [task(1, { dependencies: ['MX-0099'] })], 'does not exist'],
    ['unknown versions', [task(1, { version: '9.0.0' })], 'there is no 9.0.0'],
    ['missing fields', [task(1, { acceptance: [] })], '"acceptance" is not valid'],
    ['unknown fields', [{ ...task(1), colour: 'black' } as Task], '"colour" is not a known'],
    ['a sentence with a full stop', [task(1, { title: 'It has one.' })], '"title" is not valid'],
  ])('notices %s', (_name, tasks, problem) => {
    expect(validate(train(tasks)).join()).toContain(problem);
  });

  it('notices tasks that wait for each other', () => {
    const circle = [
      task(1, { dependencies: ['MX-0003'] }),
      task(2, { dependencies: ['MX-0001'] }),
      task(3, { dependencies: ['MX-0002'] }),
    ];
    expect(validate(train(circle))).toEqual([
      'Tasks wait for each other: MX-0001 -> MX-0003 -> MX-0002 -> MX-0001',
    ]);
  });
});

describe('statuses', () => {
  it('follows from what has happened so far', () => {
    const tasks = [
      task(1),
      task(2, { dependencies: ['MX-0001'] }),
      task(3, { dependencies: ['MX-0002'] }),
      task(4),
      task(5),
      task(6, { dependencies: ['MX-0005'] }),
      task(7, { dependencies: ['MX-0006'] }),
      task(8),
      task(9),
    ];
    const status = statuses(
      train(tasks, {
        ...done(1),
        skipped: { 'MX-0009': { date: '2027-01-01', reason: 'The cat said no' } },
      }),
      new Set(['MX-0004']),
      new Set(['MX-0005']),
    );
    expect([...status.values()]).toEqual([
      'completed',
      'ready',
      'pending',
      'in_progress',
      'failed',
      'blocked',
      'blocked',
      'ready',
      'skipped',
    ]);
  });

  it('offers work whose foundation is finished, but not on main yet', () => {
    const tasks = [
      task(1),
      task(2, { dependencies: ['MX-0001'] }),
      task(3, { priority: 1 }),
      task(4, { dependencies: ['MX-0003'] }),
    ];
    const full = train(tasks);
    const status = statuses(full, new Set(['MX-0001']));
    expect(workable(full, status).map(({ id }) => id)).toEqual(['MX-0003', 'MX-0002']);
  });

  it('counts on from the highest id', () => {
    expect(nextId([])).toBe('MX-0001');
    expect(nextId([task(7), task(3)])).toBe('MX-0008');
  });

  it('is quick with years of work', () => {
    const tasks = Array.from({ length: 2000 }, (_, i) =>
      task(i + 1, i % 10 === 0 ? {} : { dependencies: [task(i).id] }),
    );
    const start = performance.now();
    const full = train(tasks, done(1, 2, 3));
    expect(validate(full)).toEqual([]);
    expect(workable(full, statuses(full))).toHaveLength(200);
    expect(performance.now() - start).toBeLessThan(500);
  });
});

describe('pick', () => {
  it('explains why the others wait', () => {
    const tasks = [task(1), task(2, { dependencies: ['MX-0009'] }), task(3), task(9)];
    const wagons = [wagon(2), wagon(1), wagon(1), wagon(3), wagon(5)];
    const { picked, waiting } = pick(train(tasks), wagons, 1);
    expect(picked.map(({ task }) => task)).toEqual(['MX-0001']);
    expect(Object.fromEntries(waiting.map(({ task, reason }) => [task, reason]))).toEqual({
      'MX-0001': 'is on the branch twice, only the first one counts',
      'MX-0002': 'waits for MX-0009',
      'MX-0003': 'has its turn on another day',
      'MX-0005': 'is not in the backlog',
    });
  });

  it('respects the limits of the day', () => {
    expect(room(CONFIG, 0, undefined)).toBe(5);
    expect(room(CONFIG, 3, undefined)).toBe(2);
    expect(room(CONFIG, 6, undefined)).toBe(0);
    expect(room(CONFIG, 6, 5)).toBe(1);
    expect(room(CONFIG, 7, 5)).toBe(0);
  });
});

describe('addEntry', () => {
  it('creates the section when it is needed, and sorts what is in it', () => {
    let text = '# Changelog\n\n## [0.1.0] First Life\n\n### Added\n\n- A cat.\n';
    text = addEntry(text, 'Fixed', 'The door.');
    text = addEntry(text, 'Added', 'A window.');
    text = addEntry(text, 'Added', 'A chair.');
    expect(text).toBe(
      '# Changelog\n\n## [Unreleased]\n\n### Added\n\n- A window.\n- A chair.\n\n### Fixed\n\n- The door.\n\n## [0.1.0] First Life\n\n### Added\n\n- A cat.\n',
    );
  });

  it('knows what is news', () => {
    expect(headingFor('feat(fun): add rain')).toBe('Added');
    expect(headingFor('fix: stop the rain')).toBe('Fixed');
    expect(headingFor('perf(ui): rain faster')).toBe('Changed');
    expect(headingFor('test: count the drops')).toBeUndefined();
  });
});

describe('renderProgress', () => {
  it('counts what is done', () => {
    const table = renderProgress(train([task(1), task(2), task(3), task(4)], done(1)));
    expect(table).toContain('| 0.2.0 Second Life | January | `█████░░░░░░░░░░░░░░░` | 1 of 4 |');
  });
});
