import { beforeEach, describe, expect, it } from 'vitest';
import { createMachine, type Machine } from '../../testing/machine.ts';

let machine: Machine;
beforeEach(async () => {
  machine = await createMachine();
});
const run = (line: string, input?: string) =>
  machine.run(line, input === undefined ? {} : { input });
const out = async (line: string, input?: string) => (await run(line, input)).out;

describe('xargs', () => {
  it('gives many words to one call, echo unless told otherwise', async () => {
    expect(await out('xargs', 'one  two\n\nthree\n')).toBe('one two three\n');
    expect(await out('seq 6000 | xargs | wc -l')).toContain('2');
  });

  it('gives only so many with -n', async () => {
    expect(await out('xargs -n 2 echo got', 'a b c d e')).toBe('got a b\ngot c d\ngot e\n');
    expect(await out('xargs -n1', 'a b')).toBe('a\nb\n');
  });

  it('leaves the flags of the command to the command', async () => {
    await run('seq 3 > n');
    expect(await out('echo n | xargs head -n 1')).toBe('1\n');
  });

  it('puts each line where the braces are', async () => {
    expect(await out('xargs -I {} echo "<{}>" {}', '  a  b\n\nc $&\n')).toBe(
      '<a  b> a  b\n<c $&> c $&\n',
    );
  });

  it('keeps words together that are quoted', async () => {
    expect(await out('xargs -n 1', `"a b" 'c d' e\\ f ""`)).toBe('a b\nc d\ne f\n\n');
    expect(await run('xargs', 'it "never ends')).toMatchObject({ out: '', status: 2 });
  });

  it('takes what find -print0 writes exactly as it is', async () => {
    await run('mkdir box; touch "box/a b" "box/it\'s"');
    expect(await out('find box -type f -print0 | xargs -0 -n 1')).toBe("box/a b\nbox/it's\n");
    expect(await run('find box -type f -print0 | xargs --null rm')).toMatchObject({ status: 0 });
    expect(await out('find box -type f')).toBe('');
  });

  it('runs nothing when there is nothing', async () => {
    expect(await run('xargs echo hello', '  \n')).toMatchObject({ out: '', status: 0 });
  });

  it('goes on after a failing call, and ends with an error', async () => {
    const result = await run('echo nothing welcome.txt | xargs -n 1 wc -l');
    expect(result.status).toBe(123);
    expect(result.out).toContain('welcome.txt');
    expect(result.err).toContain('nothing');
  });

  it('gives up on a command that does not exist', async () => {
    const result = await run('xargs -n 1 nosuch', 'a b c');
    expect(result.status).toBe(127);
    expect(result.err.match(/not found/g)).toHaveLength(1);
  });

  it('keeps cd and exit to itself', async () => {
    await run('echo /etc | xargs cd');
    expect(await out('pwd')).toBe('/home/anjo\n');
    expect(await run('echo 3 | xargs exit')).toMatchObject({ status: 123 });
  });

  it.each(['xargs -n 0', 'xargs -n two', 'xargs -n', 'xargs -x', 'xargs -n 1 -I {} echo'])(
    'refuses %s',
    async (line) => {
      expect(await run(line, 'a')).toMatchObject({ out: '', status: 2 });
    },
  );

  it('ends with the pipe behind it, and with Ctrl+C', async () => {
    expect(await out('yes | xargs -n 1 echo | head -n 2')).toBe('y\ny\n');
    const stop = new AbortController();
    const running = machine.run('yes | xargs -n 1 true', { signal: stop.signal });
    setTimeout(() => stop.abort(), 30);
    expect((await running).status).toBe(130);
  });
});
