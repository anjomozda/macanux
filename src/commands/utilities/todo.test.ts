import { beforeEach, describe, expect, it } from 'vitest';
import { stripAnsi } from '../../terminal/ansi.ts';
import { createMachine, type Machine } from '../../testing/machine.ts';

const FILE = '/home/anjo/todo.txt';

describe('todo', () => {
  let machine: Machine;
  beforeEach(async () => {
    machine = await createMachine();
  });
  const out = async (line: string) => (await machine.run(line)).out;
  const file = () => machine.system.fs.readText(FILE);
  const write = (text: string) => machine.system.fs.writeFile(FILE, text);

  it('writes one line for each task', async () => {
    expect(await out('todo')).toMatch(/^Nothing to do/);
    expect(await out('todo buy tuna')).toBe('1  buy tuna\n');
    expect(await out('todo call the vet due:2026-01-12 -p a')).toBe(
      '2  (A) call the vet  in 3 days\n',
    );
    expect(file()).toBe('2026-01-09 buy tuna\n(A) 2026-01-09 call the vet due:2026-01-12\n');
    expect(await out('todo')).toBe('2  (A) call the vet  in 3 days\n1  buy tuna\n');
  });

  it('takes a star and a quoted text as they are', async () => {
    await machine.run('todo buy 3 * tuna; todo "done with this"; todo edit the article');
    expect(await out('todo')).toBe('1  buy 3 * tuna\n2  done with this\n3  edit the article\n');
  });

  it('ticks off by number, and the numbers stay the same', async () => {
    write('one\n(B) two\nthree\n');
    expect(await out('todo done 2 1')).toBe('Done: two\nDone: one\n');
    expect(file()).toBe('x 2026-01-09 one\nx 2026-01-09 two pri:B\nthree\n');
    expect(await out('todo')).toBe('3  three\n');
    expect(await out('todo --all')).toBe('3  three\n1  ✓ one\n2  ✓ two\n');
    expect(await out('todo done 3; todo')).toMatch(/^Done: three\nNothing to do/);
  });

  it('is careful about numbers that make no sense', async () => {
    write('one\n\nx two\n');
    for (const [line, message] of [
      ['todo done 2', 'there is no task 2'],
      ['todo done 9', 'there is no task 9'],
      ['todo done 3', '3 was done already'],
    ] as const) {
      expect(await machine.run(line)).toEqual({ out: '', err: `todo: ${message}\n`, status: 1 });
    }
    expect((await machine.run('todo done')).status).toBe(2);
    expect((await machine.run('todo done with this')).status).toBe(2);
    expect((await machine.run('todo pay due:soon')).status).toBe(2);
    expect(file()).toBe('one\n\nx two\n');
  });

  it('respects what was written by hand', async () => {
    write('  odd   spaces \r\n\n# a remark\r\n(A) last line without an end');
    await machine.run('todo done 1');
    await machine.run('todo new');
    expect(file()).toBe(
      'x 2026-01-09   odd   spaces \r\n\n# a remark\r\n(A) last line without an end\n2026-01-09 new\n',
    );
    expect(await out('todo')).toBe('4  (A) last line without an end\n3  # a remark\n5  new\n');
  });

  it('makes late tasks stand out', async () => {
    write(
      'a due:2026-01-07\nb due:2026-01-08\nc due:2026-01-09\nd due:2026-01-10\ne due:2027-03-01',
    );
    expect(await out('todo')).toBe(
      [
        '1  a  2 days late',
        '2  b  1 day late',
        '3  c  today',
        '4  d  tomorrow',
        '5  e  01 Mar 2027',
        '',
      ].join('\n'),
    );
    const colours = (await machine.run('todo', { tty: {} })).out.split('\n');
    expect(colours[0]).toContain('\u001b[31m2 days late');
    expect(colours[3]).not.toContain('\u001b[31m');
  });

  it('fits on a phone', async () => {
    write('(A) a task that is much longer than the screen of a phone due:2026-01-01\nshort\n');
    const { out: text } = await machine.run('todo', { tty: { columns: 36 } });
    const lines = stripAnsi(text).split('\n');
    expect(Math.max(...lines.map((line) => line.length))).toBeLessThanOrEqual(36);
    expect(lines.join(' ').replace(/\s+/g, ' ')).toMatch(/phone 8 days late/);
  });

  it('opens the file with todo edit', async () => {
    const opened: unknown[] = [];
    const open = async (app: string, params: unknown) => {
      opened.push(app, (params as { file: string }).file);
      return undefined;
    };
    await machine.run('todo edit', { tty: { open } });
    expect(opened).toEqual(['nano', FILE]);
    expect((await machine.run('todo edit')).status).toBe(1);
  });
});
