import { FsError } from '../../filesystem/errors.ts';
import { depthBelow, globToRegExp } from '../../filesystem/glob.ts';
import type { Stat } from '../../filesystem/vfs.ts';
import { UsageError } from '../../terminal/errors.ts';
import { quote } from '../_files.ts';
import { defineCommand } from '../types.ts';

const SIZES: Record<string, number> = { c: 1, k: 1024, M: 1024 ** 2, G: 1024 ** 3 };

type Test = (stat: Stat) => boolean;

export default defineCommand({
  name: 'find',
  summary: 'search for files by name, type or size',
  since: '0.1.0',
  description: [
    'Walks through a directory and prints everything that passes all tests. Quote patterns, so that the shell leaves them alone.',
    '',
    '-name <pattern>: the name matches, for example "*.txt"',
    '-iname <pattern>: the same, but upper and lower case do not matter',
    '-type <f|d>: only files or only directories',
    '-size <+n|-n>: larger or smaller than n bytes, or n with k, M or G',
    '-empty: nothing in it',
    '-maxdepth <n>: do not go deeper',
    '-print0: end each name with a zero byte, for xargs -0',
  ].join('\n'),
  passthrough: true,
  args: [{ name: 'path and tests', optional: true, many: true, complete: 'path' }],
  examples: [
    { command: 'find ~ -name "*.txt"', note: 'all text files at home' },
    { command: 'find / -type d -maxdepth 1', note: 'what the disk is made of' },
    { command: 'find . -size +200c -type f', note: 'files with more than 200 bytes' },
  ],
  macan: 'Looking for me? Try the warmest directory.',
  seeAlso: ['tree', 'grep', 'ls'],
  run({ args, fs, path, stdout, print, complain, style }) {
    const roots: string[] = [];
    const tests: Test[] = [];
    let maxDepth = Number.POSITIVE_INFINITY;
    const rest = [...args];
    let zero = false;
    while (rest[0] !== undefined && !rest[0].startsWith('-')) roots.push(rest.shift()!);

    while (rest.length > 0) {
      const test = rest.shift()!;
      const value = (): string => {
        const next = rest.shift();
        if (next === undefined) throw new UsageError(`${test} needs a value`);
        return next;
      };
      switch (test) {
        case '-name': {
          const pattern = globToRegExp(value());
          tests.push((stat) => pattern.test(stat.name));
          break;
        }
        case '-iname': {
          const pattern = globToRegExp(value().toLowerCase());
          tests.push((stat) => pattern.test(stat.name.toLowerCase()));
          break;
        }
        case '-type': {
          const kind = { f: 'file', d: 'dir' }[value()];
          if (!kind) throw new UsageError('-type is either f or d');
          tests.push((stat) => stat.kind === kind);
          break;
        }
        case '-size': {
          const text = value();
          const [, sign, amount, unit = 'c'] = /^([+-]?)(\d+)([ckMG])?$/.exec(text) ?? [];
          if (amount === undefined) throw new UsageError(`"${text}" is not a size`);
          const bytes = Number(amount) * SIZES[unit]!;
          tests.push(({ size }) =>
            sign === '+' ? size > bytes : sign === '-' ? size < bytes : size === bytes,
          );
          break;
        }
        case '-empty':
          tests.push((stat) =>
            stat.kind === 'dir'
              ? fs.asRoot(() => fs.readdir(stat.path).length === 0)
              : !stat.device && stat.size === 0,
          );
          break;
        case '-maxdepth':
          maxDepth = Number(value());
          if (!Number.isInteger(maxDepth)) throw new UsageError('-maxdepth needs a whole number');
          break;
        case '-print0':
          zero = true;
          break;
        default:
          throw new UsageError(`unknown test ${test}`);
      }
    }

    for (const root of roots.length > 0 ? roots : ['.']) {
      const top = path(root);
      try {
        for (const stat of fs.walk(top)) {
          if (depthBelow(top, stat.path) > maxDepth) continue;
          if (!tests.every((test) => test(stat))) continue;
          const below = stat.path.slice(top === '/' ? 0 : top.length);
          const shown = stat.path === top ? root : root.replace(/\/$/, '') + below;
          const open = `${stat.kind === 'dir' ? 'cd' : 'cat'} ${quote(stat.path)}`;
          if (zero) stdout.write(`${shown}\0`);
          else print(style.command(open, shown));
        }
      } catch (error) {
        if (!(error instanceof FsError)) throw error;
        complain(`${root}: ${error.reason}`);
      }
    }
  },
});
