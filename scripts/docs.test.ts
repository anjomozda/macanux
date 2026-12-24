import { describe, expect, it } from 'vitest';
import { replaceBlock } from './docs.ts';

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
