import { describe, expect, it } from 'vitest';
import { lintCommit } from './commit-lint.ts';

describe('commit messages', () => {
  it.each([
    'feat(terminal): add history search',
    'fix: keep the cursor visible',
    'feat(api)!: rename the registry\n\nBREAKING CHANGE: use defineCommand',
    'feat(commands): add calc\n\nSupports + - * / and brackets.\n\nTask: MX-0001',
    'docs: explain pipes\n\nNote: this line is prose, followed by more prose\nthat keeps going.',
    'fix: x\n\nCo-authored-by: Ana <123+ana@users.noreply.github.com>',
    'docs: add tasks\n\nFive a day for a month: small tools, and the cat.',
  ])('accepts %j', (message) => {
    expect(lintCommit(message)).toEqual([]);
  });

  it.each([
    ['update stuff', /header must read/],
    ['feat: Add things', /lower-case/],
    ['feat: add things.', /full stop/],
    [`feat: ${'x'.repeat(120)}`, /limit is 100/],
    ['feat: a\nb', /second line/],
    ['feat: a\n\nSession: https://example.com/1', /unknown trailer/],
    ['feat: a\n\nCo-authored-by: Tool <noreply@example.com>', /belongs to a person/],
    ['feat: a\n\nGenerated with a tool', /describe the change/],
  ])('refuses %j', (message, problem) => {
    expect(lintCommit(message).join('\n')).toMatch(problem);
  });
});
