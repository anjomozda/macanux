import { beforeEach, describe, expect, it } from 'vitest';
import { seedFiles } from '../../filesystem/seed/index.ts';
import { stripAnsi } from '../../terminal/ansi.ts';
import { createMachine, type Machine } from '../../testing/machine.ts';
import { parseQuotes } from './quote.ts';

const file = seedFiles.get('/usr/share/quotes/computing')!;
const quotes = parseQuotes(file);

let machine: Machine;
beforeEach(async () => {
  machine = await createMachine();
});

describe('quote', () => {
  it('has at least 20 of them, all with a person, a source and a year', () => {
    expect(quotes.length).toBeGreaterThanOrEqual(20);
    expect(quotes, 'no entry has been left out').toHaveLength(file.match(/^%$/gm)!.length);
    expect(new Set(quotes.map(({ text }) => text)).size).toBe(quotes.length);
    for (const { text, person, source } of quotes) {
      expect(text.length, 'only short ones').toBeLessThan(240);
      expect(person).toMatch(/^[A-Z]/);
      expect(source).toMatch(/., (18|19|20)\d\d$/);
    }
  });

  it('prints the words, and below them who said it', async () => {
    const { out } = await machine.run('quote insight');
    expect(out).toBe(
      'The purpose of computing is insight, not numbers.\n' +
        '    Richard Hamming, Numerical Methods for Scientists and Engineers, 1962\n',
    );
  });

  it('finds words and names, in any case', async () => {
    for (let i = 0; i < 20; i++) {
      expect((await machine.run('quote SIMPLICITY')).out).toMatch(/simplicity/i);
      expect((await machine.run('quote fred brooks')).out).toMatch(/ {4}Fred Brooks, /);
    }
    const { status, err } = await machine.run('quote tuna');
    expect(status).toBe(1);
    expect(err).toBe('quote: nobody here has said anything about "tuna"\n');
  });

  it('fits on a phone', async () => {
    for (let i = 0; i < 40; i++) {
      const { out } = await machine.run('quote', { tty: { columns: 38 } });
      for (const line of stripAnsi(out).split('\n')) expect(line.length).toBeLessThanOrEqual(38);
    }
  });
});
