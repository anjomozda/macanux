import { beforeEach, describe, expect, it } from 'vitest';
import { stripAnsi } from '../../terminal/ansi.ts';
import { visibleWidth } from '../../terminal/layout.ts';
import { createMachine, type Machine } from '../../testing/machine.ts';

let machine: Machine;
beforeEach(async () => {
  machine = await createMachine();
});

describe('cowsay', () => {
  it('draws one bubble around the text', async () => {
    const { out } = await machine.run('cowsay moo, human');
    const [top, text, bottom, first] = out.split('\n');
    expect(top).toBe(`╭${'─'.repeat(12)}╮`);
    expect(text).toBe('│ moo, human │');
    expect(bottom).toMatch(/^╰─┬─+╯$/);
    expect(first).toMatch(/^ {2}╲ /);
  });

  it('wraps long texts and keeps line breaks', async () => {
    const { out } = await machine.run('cowsay', { input: `${'moo '.repeat(20)}\n\nend\n` });
    const lines = out.split('\n').filter((line) => line.startsWith('│'));
    expect(lines).toHaveLength(4);
    expect(new Set(lines.map((line) => line.length)).size, 'all as wide as each other').toBe(1);
    expect(lines.at(-1)).toMatch(/^│ end +│$/);
  });

  it('fits on a phone', async () => {
    const line = `cowsay ${'antidisestablishmentarianism '.repeat(4)}`;
    for (const flag of ['', '--cat']) {
      const { out } = await machine.run(`${line} ${flag}`, { tty: { columns: 36 } });
      for (const row of out.split('\n')) expect(visibleWidth(row)).toBeLessThanOrEqual(36);
    }
  });

  it('thinks, and lets somebody else talk', async () => {
    const cow = await machine.run('cowsay hm');
    const thought = await machine.run('cowsay --think hm');
    expect(thought.out).toContain('○');
    expect(thought.out).not.toContain('╲');
    const cat = await machine.run('cowsay --cat hm');
    expect(cat.out.split('\n').slice(3)).not.toEqual(cow.out.split('\n').slice(3));
  });

  it('has something to say even when nobody else does', async () => {
    expect((await machine.run('cowsay', { input: '\n' })).out).toContain('Moo.');
    expect((await machine.run('cowsay "[31m" --cat')).out).toBe(
      stripAnsi((await machine.run('cowsay "[31m" --cat')).out),
    );
  });
});
