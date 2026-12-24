import { afterEach, describe, expect, it } from 'vitest';
import { REFS } from '../engine/land.ts';
import { inspect, publish } from '../engine/publish.ts';
import { task, Yard } from './yard.ts';

let yard: Yard;
afterEach(() => yard.close());

/** Changes the result of a run, as a task with bad intentions could. */
function tamper(files: Record<string, string>, message: string, author?: string): void {
  yard.git.run(['switch', '--quiet', '--detach', REFS.main]);
  for (const [file, content] of Object.entries(files)) yard.write(file, content);
  yard.git.run(['add', '--all']);
  yard.git.run([
    'commit',
    '--quiet',
    '--no-verify',
    '-m',
    message,
    ...(author ? ['--author', author] : []),
  ]);
  yard.git.run(['update-ref', REFS.main, 'HEAD']);
  yard.git.run(['switch', '--quiet', 'main']);
}

describe('inspect', () => {
  const prepare = async () => {
    yard = new Yard([task(1), task(2), task(3), task(4)]);
    yard.finish('MX-0001', { 'src/one.txt': '1\n' });
    return yard.land();
  };

  it('accepts an honest result', async () => {
    const report = await prepare();
    expect(inspect(yard.root, report)).toEqual([]);
  });

  it('notices files that no task may change', async () => {
    const report = await prepare();
    tamper({ '.github/workflows/evil.yml': 'on: push\n' }, 'feat: be nice\n\nTask: MX-0002');
    expect(inspect(yard.root, report).join()).toContain('evil.yml is off limits for tasks');
    expect(() => publish(yard.root, report)).toThrow('Nothing was published');
  });

  it('notices strangers', async () => {
    const report = await prepare();
    tamper({ 'src/two.txt': '2\n' }, 'feat: add two\n\nTask: MX-0002', 'Dog <dog@example.com>');
    expect(inspect(yard.root, report).join()).toContain('is not from Anjo');
  });

  it('notices commits without a task, and tasks that come twice', async () => {
    const report = await prepare();
    tamper({ 'src/two.txt': '2\n' }, 'feat: add two');
    tamper({ 'src/three.txt': '3\n' }, 'feat: add three\n\nTask: MX-0001');
    const problems = inspect(yard.root, report).join('\n');
    expect(problems).toContain('has to belong to exactly one task');
    expect(problems).toContain('A task has landed twice');
  });

  it('notices when there is too much for one day', async () => {
    const report = await prepare();
    for (const number of [2, 3, 4]) {
      tamper({ [`src/${number}.txt`]: 'x\n' }, `feat: add ${number}\n\nTask: MX-000${number}`);
    }
    expect(inspect(yard.root, report)).toContain('4 tasks in one day are too many');
  });

  it('notices finished work that got lost', async () => {
    yard = new Yard([task(1), task(2), task(3)]);
    yard.finish('MX-0001', { 'src/one.txt': '1\n' });
    yard.finish('MX-0002', { 'src/two.txt': '2\n' });
    const report = await yard.land({ count: 1 });
    yard.git.run(['update-ref', REFS.next, REFS.main]);
    expect(inspect(yard.root, report)).toEqual(['MX-0002 got lost']);
  });
});
