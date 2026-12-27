import { beforeEach, describe, expect, it } from 'vitest';
import { createMachine, type Machine } from '../../testing/machine.ts';
import { readDate } from './timestamp.ts';

let machine: Machine;
beforeEach(async () => {
  machine = await createMachine();
});
const timestamp = async (text = '') => (await machine.run(`timestamp ${text}`)).out.trim();
/** The clock of the test machine: 9 January 2026, noon, wherever the test runs. */
const local = (...parts: [number, number, number, number?, number?, number?]) =>
  new Date(...parts).getTime();

describe('timestamp', () => {
  it('prints the present as a number', async () => {
    expect(await timestamp()).toBe(String(machine.system.now() / 1000));
    expect(await timestamp('--ms')).toBe(String(machine.system.now()));
    expect(await timestamp('now')).toBe(String(machine.system.now() / 1000));
  });

  it('turns numbers into dates, and sees what they count', async () => {
    const seconds = await timestamp('1767956400');
    expect(seconds).toContain('2026-01-09T11:00:00Z');
    expect(seconds).toMatch(/UTC +2026-01-09 11:00:00, Friday/);
    expect(await timestamp('1767956400000')).toBe(seconds);
    expect(await timestamp('1767956400123')).toContain('2026-01-09T11:00:00.123Z');
    expect(await timestamp('0')).toContain('1970-01-01T00:00:00Z');
    expect(await timestamp('-1')).toContain('1969-12-31T23:59:59Z');
    expect(await timestamp('--ms 5000')).toContain('1970-01-01T00:00:05Z');
  });

  it.each([
    ['2026-01-09T11:00:00Z', Date.UTC(2026, 0, 9, 11)],
    ['2026-01-09 11:00 UTC', Date.UTC(2026, 0, 9, 11)],
    ['2026-01-09T11:00:00+02:00', Date.UTC(2026, 0, 9, 9)],
    ['2026-01-09T11:00:00.5-0530', Date.UTC(2026, 0, 9, 16, 30, 0, 500)],
    ['2026-01-09T11:00+01', Date.UTC(2026, 0, 9, 10)],
    ['2026-01-09', local(2026, 0, 9)],
    ['2026-1-9 8:05', local(2026, 0, 9, 8, 5)],
    ['1960-05-01 12:30:15', local(1960, 4, 1, 12, 30, 15)],
    ['today', local(2026, 0, 9)],
    ['yesterday', local(2026, 0, 8)],
    ['tomorrow 9:00', local(2026, 0, 10, 9)],
    ['NOW', local(2026, 0, 9, 12)],
  ])('understands %s', (text, time) => {
    expect(readDate(text, local(2026, 0, 9, 12))).toBe(time);
  });

  it.each(['2026-02-30', '2026-13-01', '2026-01-09 25:00', '9.1.2026', 'next tuesday', 'todayish'])(
    'does not pretend to understand %s',
    async (text) => {
      expect(readDate(text, 0)).toBeUndefined();
      const { status, err } = await machine.run(`timestamp ${text}`);
      expect(status).toBe(1);
      expect(err).toContain('2026-01-09 18:30');
    },
  );

  it('gives back what it was given', async () => {
    const number = await timestamp('2031-07-04 05:06:07');
    expect(await timestamp(number)).toContain('2031-07-04 05:06:07');
    expect((await machine.run('timestamp 99999999999999999')).err).toMatch(/no calendar/);
  });
});
