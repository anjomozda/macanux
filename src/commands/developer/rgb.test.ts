import { beforeEach, describe, expect, it } from 'vitest';
import { stripAnsi } from '../../terminal/ansi.ts';
import { createMachine, type Machine } from '../../testing/machine.ts';

let machine: Machine;
beforeEach(async () => {
  machine = await createMachine();
});
const out = async (line: string) => (await machine.run(line)).out;

describe('rgb', () => {
  it('says what color says', async () => {
    const text = await out('rgb 57 255 20');
    expect(text).toContain('hex        #39ff14\n');
    expect(text).toBe(await out('color "#39ff14"'));
  });

  it('knows the names of a colour', async () => {
    expect(await out('rgb 0 255 255')).toContain('name       aqua, cyan\n');
    expect(await out('rgb 1 2 3')).not.toContain('name ');
  });

  it('mixes evenly to the eye', async () => {
    // Half way in Oklab from black to white, which is darker than the half of the numbers.
    expect(await out('rgb --mix black white 3')).toBe(
      '#000000  rgb(0, 0, 0)\n#636363  rgb(99, 99, 99)\n#ffffff  rgb(255, 255, 255)\n',
    );
  });

  it('prints five steps unless told otherwise, from one end to the other', async () => {
    const lines = (await out('rgb --mix "#000" "#39ff14"')).trimEnd().split('\n');
    expect(lines).toHaveLength(5);
    expect(lines[0]).toContain('#000000');
    expect(lines[4]).toContain('#39ff14');
  });

  it('fits on a phone', async () => {
    const { out: text } = await machine.run('rgb -m white "#fefefe" 3', { tty: { columns: 38 } });
    const lines = stripAnsi(text).trimEnd().split('\n');
    expect(lines.filter((line) => line.length > 38)).toEqual([]);
    expect(text).not.toBe(stripAnsi(text));
  });

  it.each([
    ['rgb 300 0 0', '300 is outside of 0 to 255'],
    ['rgb 0 -1 0', '-1 is outside of 0 to 255'],
    ['rgb 0 0 1.5', 'not a whole number'],
    ['rgb 1 2', 'three numbers'],
    ['rgb --mix black', 'two colours'],
    ['rgb --mix black nonsense', 'not a colour'],
    ['rgb --mix black white 1', 'from 2 to 64'],
    ['rgb --mix black white 1e3', 'from 2 to 64'],
  ])('explains itself: %s', async (line, reason) => {
    const result = await machine.run(line);
    expect(result).toMatchObject({ out: '', status: 2 });
    expect(result.err).toContain(reason);
  });
});
