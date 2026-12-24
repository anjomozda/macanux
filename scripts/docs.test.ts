import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { replaceBlock } from './docs.ts';
import { createMachine } from '../src/testing/machine.ts';

describe('replaceBlock', () => {
  const page = 'before\n<!-- list:start -->\nold\n<!-- list:end -->\nafter\n';

  it('replaces what is between the marks and nothing else', () => {
    const once = replaceBlock(page, 'list', 'new');
    expect(once).toBe('before\n<!-- list:start -->\n\nnew\n\n<!-- list:end -->\nafter\n');
    expect(replaceBlock(once, 'list', 'new')).toBe(once);
  });

  it('complains about a block that is not there', () => {
    expect(() => replaceBlock(page, 'cats', 'new')).toThrow('There is no block called cats');
  });
});

describe('README.md', () => {
  const readme = readFileSync('README.md', 'utf8');
  const lines = /A few lines to begin with:\n\n```sh\n(.*?)```/s.exec(readme)?.[1] ?? '';

  it.each(lines.trim().split('\n'))('recommends something that works: %s', async (line) => {
    const { status, err } = await (await createMachine()).run(line);
    expect(status, err).toBe(0);
  });
});
