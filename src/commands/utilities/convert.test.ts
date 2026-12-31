import { beforeEach, describe, expect, it } from 'vitest';
import { KINDS } from '../../core/units.ts';
import { stripAnsi } from '../../terminal/ansi.ts';
import { complete } from '../../terminal/complete.ts';
import { createMachine, type Machine } from '../../testing/machine.ts';

let machine: Machine;
beforeEach(async () => {
  machine = await createMachine();
});
const out = async (line: string) => (await machine.run(line)).out;

describe('convert', () => {
  it('writes a sentence', async () => {
    expect(await out('convert 5 mi km')).toBe('5 miles = 8.04672 kilometres\n');
    expect(await out('convert 100 f c')).toBe(
      '100 degrees Fahrenheit = 37.77778 degrees Celsius\n',
    );
    expect(await out('convert 1 inch cm')).toBe('1 inch = 2.54 centimetres\n');
    expect(await out('convert 12 in ft')).toBe('12 inches = 1 foot\n');
  });

  it('does not mind how it is written', async () => {
    const answer = '5 miles = 8.04672 kilometres\n';
    for (const line of ['5mi km', '5 miles to km', '5 mi TO kilometers', '5.0 Mi Km']) {
      expect(await out(`convert ${line}`), line).toBe(answer);
    }
    expect(await out('convert mi km')).toBe('1 mile = 1.609344 kilometres\n');
    expect(await out('convert 3 fl oz ml')).toMatch(/^3 fluid ounces = 88\.72059 /);
    expect(await out('convert 80 square metres to square feet')).toMatch(
      / = 861\.1128 square feet/,
    );
    expect(await out('convert -40 °C °F')).toMatch(/^-40 .* = -40 /);
    expect(await out('convert .5 h min')).toBe('0.5 hours = 30 minutes\n');
    expect(await out('convert 5 ft in')).toBe('5 feet = 60 inches\n');
  });

  it('says what fits when two do not belong together', async () => {
    const { err, status } = await machine.run('convert 5 mi kg');
    expect(status).toBe(2);
    expect(err).toMatch(/miles are length, and kilograms are weight/);
    expect(err).toMatch(/mi fits with .*\bkm\b.*\bft\b/);
    expect(err).not.toMatch(/\blb\b/);
  });

  it('says so when there is only one unit', async () => {
    const { err, status } = await machine.run('convert 5 mi');
    expect(status).toBe(2);
    expect(err).toMatch(/into what\? mi fits with .*\bkm\b/);
  });

  it('knows what it does not know', async () => {
    for (const [line, answer] of [
      ['5 mi kilomtres', /"kilomtres" is not a unit I know\. Did you mean "kilometres"\?/],
      ['5 parsnips km', /"parsnips" is not a unit I know/],
      ['5 parsnips to km', /"parsnips" is not a unit I know/],
      ['5 mi to parsnips', /"parsnips" is not a unit I know/],
      ['1,5 mi km', /"1,5" is not a number\. The decimal sign is a point/],
      ['5', /what/],
      ['', /what/],
      ['-300 c f', /colder/],
    ] as const) {
      const { err, status } = await machine.run(`convert ${line}`);
      expect(err, line).toMatch(answer);
      expect(status, line).toBe(2);
    }
  });

  it('lists everything it knows, also on a phone', async () => {
    const all = await out('convert --list');
    for (const [kind, units] of Object.entries(KINDS)) {
      expect(all).toContain(kind);
      for (const { short, plural } of units) {
        expect(all).toContain(short);
        expect(all).toContain(plural);
      }
    }
    const narrow = await machine.run('convert --list', { tty: { columns: 36 } });
    const lines = stripAnsi(narrow.out).split('\n');
    for (const line of lines) expect(line.length).toBeLessThanOrEqual(36);
    for (const { short, plural } of Object.values(KINDS).flat()) {
      const together = lines.some((line) => `${line} `.includes(` ${short} ${plural} `));
      expect(together, `${short} and ${plural} are in one line`).toBe(true);
    }
  });

  it('offers units with Tab', () => {
    const line = 'convert 5 kilom';
    expect(complete(machine.shell, line, line.length).candidates).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ value: expect.stringMatching(/kilomet/) }),
      ]),
    );
  });
});
