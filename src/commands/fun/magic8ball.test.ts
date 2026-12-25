import { describe, expect, it } from 'vitest';
import { createMachine } from '../../testing/machine.ts';
import { ANSWERS, answerTo } from './magic8ball.ts';

describe('magic8ball', () => {
  it('does not change its mind until tomorrow', async () => {
    const machine = await createMachine();
    const ask = async (line: string) => (await machine.run(line)).out;
    const first = await ask('magic8ball "Will it rain?"');
    expect(ANSWERS).toContain(first.trimEnd());
    expect(await ask('magic8ball will it rain')).toBe(first);
    expect(await ask('8ball WILL IT... RAIN')).toBe(first);
    const week = new Set([first]);
    for (let day = 0; day < 6; day++) {
      machine.advance(86_400);
      week.add(await ask('magic8ball will it rain'));
    }
    expect(week.size).toBeGreaterThan(2);
  });

  it('has different answers for different questions, and uses all of them', () => {
    const seen = new Set(
      Array.from({ length: 2000 }, (_, i) => answerTo(`question ${i}`, 'today')),
    );
    expect(seen.size).toBe(ANSWERS.length);
    expect(new Set(ANSWERS).size).toBe(ANSWERS.length);
    expect(ANSWERS.length).toBeGreaterThanOrEqual(20);
  });

  it('wants a question', async () => {
    const machine = await createMachine();
    for (const line of ['magic8ball', 'magic8ball "?!"']) {
      const { out, status } = await machine.run(line);
      expect(out).toMatch(/waiting for a question/);
      expect(status).toBe(1);
    }
  });
});
