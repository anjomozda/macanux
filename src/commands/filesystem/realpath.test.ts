import { beforeEach, describe, expect, it } from 'vitest';
import { createMachine, type Machine } from '../../testing/machine.ts';

let machine: Machine;
beforeEach(async () => {
  machine = await createMachine();
});
const out = async (line: string) => (await machine.run(line)).out;

describe('realpath', () => {
  it.each([
    ['realpath welcome.txt', '/home/anjo/welcome.txt\n'],
    ['realpath . .. ./Projects/../Documents/', '/home/anjo\n/home\n/home/anjo/Documents\n'],
    ['realpath /../..', '/\n'],
    ['realpath "~/Projects"', '/home/anjo/Projects\n'],
  ])('%s', async (line, result) => {
    expect(await out(line)).toBe(result);
  });

  it.each([
    ['realpath nothing', 'No such file or directory'],
    ['realpath nothing/..', 'No such file or directory'],
    ['realpath welcome.txt/..', 'Not a directory'],
    ['realpath welcome.txt/', 'Not a directory'],
    ['realpath ""', 'No such file or directory'],
  ])('says what is wrong: %s', async (line, reason) => {
    const result = await machine.run(line);
    expect(result).toMatchObject({ out: '', status: 1 });
    expect(result.err).toContain(reason);
  });

  it('goes on after a missing one', async () => {
    const result = await machine.run('realpath nothing welcome.txt');
    expect(result).toMatchObject({ out: '/home/anjo/welcome.txt\n', status: 1 });
  });

  it('does not ask with --missing', async () => {
    expect(await out('realpath -m nothing/at/../all')).toBe('/home/anjo/nothing/all\n');
  });

  it.each([
    ['realpath --relative-to Documents Projects', '../Projects\n'],
    ['realpath --relative-to=. Projects/hello', 'Projects/hello\n'],
    ['realpath --relative-to Projects/hello /etc', '../../../../etc\n'],
    ['realpath --relative-to / /', '.\n'],
    ['realpath -m --relative-to /a/bc /a/b', '../b\n'],
  ])('finds the way: %s', async (line, result) => {
    expect(await out(line)).toBe(result);
  });

  it('needs the starting place to exist', async () => {
    expect(await machine.run('realpath --relative-to nowhere .')).toMatchObject({
      out: '',
      status: 1,
    });
  });
});
