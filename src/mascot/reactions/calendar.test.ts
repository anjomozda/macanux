import { describe, expect, it } from 'vitest';
import { createMachine } from '../../testing/machine.ts';

const DAY = 86_400;

/** What he says when somebody comes back at this moment after `away` seconds. */
async function greeting(date: Date, away: number, first = false): Promise<string> {
  const machine = await createMachine({ now: date.getTime() });
  machine.system.events.emit('boot', { first, away });
  return machine.said.join('\n');
}

describe('special days', () => {
  it.each([
    [2027, 1, 1, /it is 2027 now/],
    [2028, 2, 29, /does not exist/],
    [2027, 8, 8, /International Cat Day/],
    [2026, 10, 31, /Halloween/],
    [2026, 12, 24, /tree inside/],
    [2026, 11, 13, /Friday the 13th/],
  ])('%i-%i-%i is one of them, once', async (year, month, day, line) => {
    const evening = new Date(year, month - 1, day, 20);
    expect(await greeting(evening, 3 * DAY)).toMatch(line);
    expect(await greeting(evening, 3600), 'the second start of the day').not.toMatch(line);
  });

  it('begins at midnight, even for somebody who was just here', async () => {
    expect(await greeting(new Date(2027, 0, 1, 0, 5), 900)).toMatch(/2027/);
  });

  it('leaves the other days alone', async () => {
    expect(await greeting(new Date(2026, 2, 3, 20), 3 * DAY)).toMatch(
      /Not that anyone was counting/,
    );
    expect(await greeting(new Date(2026, 11, 24, 9), 3 * DAY)).not.toMatch(/tree/);
    expect(await greeting(new Date(2026, 1, 13, 9), 3 * DAY)).toMatch(/13th/);
    expect(await greeting(new Date(2026, 0, 13, 9), 3 * DAY)).not.toMatch(/13th/);
  });

  it('does not get in the way of the very first meeting', async () => {
    expect(await greeting(new Date(2027, 0, 1, 20), 0, true)).toMatch(/A human/);
  });
});
