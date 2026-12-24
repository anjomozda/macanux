import { inputLines } from '../_files.ts';
import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'sort',
  summary: 'put lines in order',
  since: '0.1.0',
  args: [{ name: 'file', optional: true, many: true, complete: 'path' }],
  flags: {
    numeric: { short: 'n', summary: 'compare numbers, not letters' },
    reverse: { short: 'r', summary: 'the other way round' },
    unique: { short: 'u', summary: 'every line only once' },
    'ignore-case': { short: 'f', summary: 'upper and lower case are the same' },
    key: { short: 'k', type: 'number', value: 'field', summary: 'sort by this field' },
    separator: { short: 't', type: 'string', value: 'char', summary: 'what stands between fields' },
  },
  examples: [
    { command: 'sort Documents/ideas.txt', note: 'from a to z' },
    { command: 'sort -t , -k 2 -n Documents/groceries.csv', note: 'by the second column' },
  ],
  macan: 'Things have an order. First me. Then the rest.',
  seeAlso: ['uniq', 'grep'],
  async run(context) {
    const { flags, print } = context;
    const lines: string[] = [];
    for await (const line of inputLines(context)) lines.push(line);

    const keyOf = (line: string): string => {
      let key = line;
      if (flags.key !== undefined) {
        const fields = flags.separator ? line.split(flags.separator) : line.trim().split(/\s+/);
        key = fields[flags.key - 1] ?? '';
      }
      return flags['ignore-case'] ? key.toLowerCase() : key;
    };
    const compare = (a: string, b: string): number => {
      const [x, y] = [keyOf(a), keyOf(b)];
      // Lines without a number come first, as they do in a real sort.
      if (flags.numeric) return (Number.parseFloat(x) || 0) - (Number.parseFloat(y) || 0);
      return x < y ? -1 : x > y ? 1 : 0;
    };

    let sorted = lines
      .map((line, index) => ({ line, index }))
      .sort((a, b) => compare(a.line, b.line) || a.index - b.index)
      .map(({ line }) => line);
    if (flags.unique) {
      sorted = sorted.filter((line, i) => i === 0 || compare(line, sorted[i - 1]!) !== 0);
    }
    if (flags.reverse) sorted.reverse();
    for (const line of sorted) print(line);
  },
});
