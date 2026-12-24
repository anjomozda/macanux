import { describe, expect, it } from 'vitest';
import { parseArgs } from './args.ts';

const spec = {
  args: [{ name: 'file', optional: true, many: true }],
  flags: {
    all: { short: 'a', summary: '' },
    long: { short: 'l', summary: '' },
    lines: { short: 'n', type: 'number', default: 10, digits: true, summary: '' },
    mode: { type: 'string', choices: ['fast', 'slow'], summary: '' },
  },
} as const;
const parse = (...argv: string[]) => parseArgs(spec, argv);

describe('parseArgs', () => {
  it('starts from defaults', () => {
    expect(parse('x')).toEqual({
      args: ['x'],
      flags: { all: false, long: false, lines: 10, mode: undefined },
    });
  });

  it('understands every way to write a value', () => {
    for (const argv of [['-n', '3'], ['-n3'], ['--lines', '3'], ['--lines=3'], ['-3'], ['-aln3']]) {
      expect(parse(...argv).flags['lines'], argv.join(' ')).toBe(3);
    }
  });

  it('combines short switches and stops at --', () => {
    expect(parse('-al', '--', '-x')).toMatchObject({
      args: ['-x'],
      flags: { all: true, long: true },
    });
  });

  it('treats a single dash as a name', () => {
    expect(parse('-').args).toEqual(['-']);
  });

  it.each([
    [['-z'], /unknown option -z/],
    [['--lnes', '3'], /Did you mean --lines/],
    [['-n'], /needs a value/],
    [['-n', 'many'], /needs a number, not "many"/],
    [['--all=yes'], /does not take a value/],
    [['--mode', 'medium'], /one of: fast, slow/],
  ])('refuses %j', (argv, message) => {
    expect(() => parse(...argv)).toThrow(message);
  });

  it('checks how many arguments there are', () => {
    const two = { args: [{ name: 'from' }, { name: 'to' }] };
    expect(() => parseArgs(two, ['a'])).toThrow('missing <to>');
    expect(() => parseArgs(two, ['a', 'b', 'c'])).toThrow('too many arguments, starting at "c"');
    expect(() => parseArgs({}, ['a'])).toThrow('takes no arguments');
  });

  it('passes unknown flags on when the command wants them', () => {
    const echo = {
      passthrough: true,
      args: [{ name: 'text', optional: true, many: true }],
      flags: { quiet: { short: 'q', summary: '' } },
    };
    expect(parseArgs(echo, ['-q', '-x', '--', '--help'])).toMatchObject({
      args: ['-x', '--', '--help'],
      flags: { quiet: true },
    });
    expect(parseArgs(echo, ['--help']).asks).toBe('help');
  });
});
