import { beforeEach, describe, expect, it } from 'vitest';
import { stripAnsi } from '../../terminal/ansi.ts';
import { createMachine, type Machine } from '../../testing/machine.ts';

let machine: Machine;
beforeEach(async () => {
  machine = await createMachine();
});
const out = async (line: string) => (await machine.run(line)).out;

describe('timer', () => {
  it('starts, and gives the prompt back', async () => {
    expect(await out('timer 10m tea')).toBe('Timer 1 ends at 12:10:00: tea\n');
    expect(await out('timer 1h 30m the washing machine')).toBe(
      'Timer 2 ends at 13:30:00: the washing machine\n',
    );
    expect(await out('timer 90')).toBe('Timer 3 ends at 12:01:30\n');
    expect(await out('timer 1d cake')).toBe('Timer 4 ends at 10 Jan 12:00: cake\n');
  });

  it('understands a unit that stands alone, and leaves numbers in the name', async () => {
    await machine.run('timer 10 minutes tea; timer 5 6 eggs; timer 1:30:00 2 cakes');
    const all = machine.system.timers.running.map(({ seconds, label }) => [seconds, label]);
    expect(all).toEqual([
      [5, '6 eggs'],
      [600, 'tea'],
      [5400, '2 cakes'],
    ]);
  });

  it('lists what is running, the next one first', async () => {
    expect(await out('timer')).toMatch(/^No timer/);
    await machine.run('timer 10m tea; timer 90; timer 2d patience');
    machine.advance(30);
    const rows = (await out('timer')).trimEnd().split('\n');
    expect(rows.map((row) => row.trim().split(/ {2,}/))).toEqual([
      ['2', '1m', '12:01:30'],
      ['1', '9m 30s', '12:10:00', 'tea'],
      ['3', '1d 23h 59m', '11 Jan 12:00', 'patience'],
    ]);
  });

  it('fits on a phone', async () => {
    await machine.run('timer 40d something that takes quite a long time');
    const { out: text } = await machine.run('timer', { tty: { columns: 36 } });
    for (const line of stripAnsi(text).split('\n')) expect(line.length).toBeLessThanOrEqual(36);
  });

  it('cancels', async () => {
    await machine.run('timer 10m tea');
    expect(await out('timer --cancel 1')).toBe('Timer 1 is cancelled: tea\n');
    const { err, status } = await machine.run('timer -c 1');
    expect(err).toBe('timer: there is no timer 1\n');
    expect(status).toBe(1);
    expect(machine.system.timers.running).toEqual([]);
  });

  it.each([
    ['timer soon', /"soon" is not a duration/],
    ['timer 0 tea', /over before/],
    ['timer 400d', /a year/],
    ['timer tea 10m', /"tea" is not a duration/],
  ])('%s is refused', async (line, answer) => {
    const { err, status } = await machine.run(line);
    expect(err).toMatch(answer);
    expect(status).toBe(2);
    expect(machine.system.timers.running).toEqual([]);
  });
});
