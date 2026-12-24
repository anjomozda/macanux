import { beforeEach, describe, expect, it } from 'vitest';
import { randomInt, seededRng } from '../../core/random.ts';
import { createMachine, type Machine } from '../../testing/machine.ts';
import { foldLine } from './fold.ts';

let machine: Machine;
beforeEach(async () => {
  machine = await createMachine();
});
const fold = async (options: string, input: string) =>
  (await machine.run(`fold ${options}`, { input })).out;

describe('fold', () => {
  it('breaks at an exact width', async () => {
    expect(await fold('-w 3', 'abcdefgh\nabc\n\n')).toBe('abc\ndef\ngh\nabc\n\n');
    expect(await fold('-3', 'abcd')).toBe('abc\nd\n');
    expect(await fold('', `${'x'.repeat(80)}\n${'y'.repeat(81)}\n`)).toBe(
      `${'x'.repeat(80)}\n${'y'.repeat(80)}\ny\n`,
    );
  });

  it('breaks behind spaces when asked to', async () => {
    expect(await fold('-s -w 10', 'the black cat sleeps\n')).toBe('the black \ncat sleeps\n');
    expect(await fold('-s -w 5', 'a wonderful day\n')).toBe('a \nwonde\nrful \nday\n');
  });

  it('never loses a character', () => {
    const rng = seededRng(3);
    for (let i = 0; i < 500; i++) {
      const line = Array.from({ length: randomInt(rng, 0, 60) }, () =>
        rng() < 0.2 ? ' ' : rng() < 0.1 ? '\u{1f408}' : 'x',
      ).join('');
      const width = randomInt(rng, 1, 20);
      for (const atSpaces of [true, false]) {
        const pieces = foldLine(line, width, atSpaces);
        expect(pieces.join('')).toBe(line);
        for (const piece of pieces) expect([...piece].length).toBeLessThanOrEqual(width);
      }
    }
  });

  it('reads files, and refuses nonsense', async () => {
    const { out } = await machine.run('fold -w 10 welcome.txt');
    expect(out.split('\n').every((line) => line.length <= 10)).toBe(true);
    expect((await machine.run('fold -w 0', { input: 'x' })).status).toBe(2);
  });
});
