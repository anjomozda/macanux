import { afterEach, describe, expect, it, vi } from 'vitest';
import { seedFiles } from '../../filesystem/seed/index.ts';
import { createMachine } from '../../testing/machine.ts';

const jokes = seedFiles
  .get('/usr/share/jokes/macanux')!
  .split(/^%$/m)
  .map((joke) => joke.trim());

afterEach(() => void vi.useRealTimers());

describe('joke', () => {
  it('has a file full of them, in the format of fortune', () => {
    expect(jokes.length).toBeGreaterThanOrEqual(25);
    expect(new Set(jokes).size).toBe(jokes.length);
    for (const joke of jokes) {
      expect(joke).not.toBe('');
      expect(joke.split('\n').length, 'one line, or a question and an answer').toBeLessThan(3);
    }
  });

  it('never tells the same one twice in a row', async () => {
    const machine = await createMachine();
    let last = '';
    for (let i = 0; i < 60; i++) {
      const { out } = await machine.run('joke');
      expect(out).not.toBe(last);
      last = out;
    }
  });

  it('leaves a moment before the answer, but only for people', async () => {
    const question = jokes.findIndex((joke) => joke.includes('\n'));
    const machine = await createMachine({ rng: () => question / jokes.length });
    vi.useFakeTimers();
    let done = false;
    const running = machine.run('joke', { tty: {} }).then((result) => ((done = true), result));
    await vi.advanceTimersByTimeAsync(500);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(2000);
    expect((await running).out.split('\n').length).toBeGreaterThan(2);
  });

  it('reads jokes that people add, and notices when all are gone', async () => {
    const machine = await createMachine();
    machine.system.fs.asRoot(() => {
      machine.system.fs.writeFile('/usr/share/jokes/macanux', 'Mine.\n%\n');
    });
    expect((await machine.run('joke')).out).toBe('Mine.\n');
    expect((await machine.run('joke')).out).toBe('Mine.\n');
    machine.system.fs.asRoot(() => machine.system.fs.writeFile('/usr/share/jokes/macanux', ''));
    expect((await machine.run('joke')).status).toBe(1);
  });
});
