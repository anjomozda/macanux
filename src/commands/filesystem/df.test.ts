import { beforeEach, describe, expect, it } from 'vitest';
import { stripAnsi } from '../../terminal/ansi.ts';
import { visibleWidth } from '../../terminal/layout.ts';
import { createMachine, type Machine } from '../../testing/machine.ts';

let machine: Machine;
beforeEach(async () => {
  machine = await createMachine();
});
const read = async () => {
  const { out } = await machine.run('df');
  return Object.fromEntries(
    out
      .trimEnd()
      .split('\n')
      .slice(1)
      .map((line) => line.split(/\s+/))
      .map(([, size, used, free, , at]) => [at!, { size, used, free }]),
  );
};

describe('df', () => {
  it('shows the real numbers in bytes when nobody is watching', async () => {
    const before = await read();
    expect(before['/tmp']!.used).toBe('0');
    expect(Number(before['/']!.used)).toBe(machine.system.fs.used);
    await machine.run('echo -n 1234567890 > new; echo -n 12345 > /tmp/short');
    const after = await read();
    expect(Number(after['/']!.used) - Number(before['/']!.used)).toBe(10);
    expect(Number(after['/tmp']!.used) - Number(before['/tmp']!.used)).toBe(5);
    expect(Number(before['/']!.free) - Number(after['/']!.free)).toBe(15);
    expect(after['/proc']).toEqual({ size: '-', used: '-', free: '-' });
  });

  it('fits on every screen, and has a bar where there is room', async () => {
    for (const columns of [36, 50, 80]) {
      const text = stripAnsi((await machine.run('df', { tty: { columns } })).out);
      for (const line of text.split('\n')) expect(visibleWidth(line)).toBeLessThanOrEqual(columns);
      expect(text.includes('▄')).toBe(columns === 80);
      expect(text).toContain('64M');
    }
  });
});
