import { sources, splitLines } from '../_files.ts';
import { defineCommand } from '../types.ts';

const ESCAPES: Readonly<Record<string, string>> = { t: '\t', n: '\n', '0': '' };

/** `,:\t` as a list with one entry per column. */
const parseDelimiters = (list: string): string[] => {
  const signs = [...list.matchAll(/\\(.)|./gsu)].map(([sign, escaped]) =>
    escaped === undefined ? sign : (ESCAPES[escaped] ?? escaped),
  );
  return signs.length > 0 ? signs : [''];
};

export default defineCommand({
  name: 'paste',
  summary: 'put files next to each other',
  since: '0.2.0',
  description:
    'Joins the first lines of all files, then the second ones, and so on, with a tab between them. A file that ends early leaves its column empty. A - stands for standard input. When there are several, they take turns, so paste - - makes two columns out of one.',
  args: [{ name: 'file', optional: true, many: true, complete: 'path' }],
  flags: {
    delimiters: {
      short: 'd',
      type: 'string',
      value: 'list',
      summary: 'what stands between the columns, one character after the other',
    },
    serial: { short: 's', summary: 'turn every file into one line' },
  },
  examples: [
    { command: 'seq 6 | paste - - -', note: 'three columns' },
    { command: 'seq 4 | paste -s -d +', note: '1+2+3+4' },
    {
      command: 'cut -d , -f 1 ~/Documents/groceries.csv | paste -s -d ,',
      note: 'a column becomes a line',
    },
  ],
  macan: 'I sit between things as well. It is called a delimiter.',
  seeAlso: ['cut', 'tr'],
  async run(context) {
    const { args, flags, print } = context;
    const names = args.length > 0 ? args : ['-'];
    const delimiters = parseDelimiters(flags.delimiters ?? '\t');
    const join = (cells: readonly string[]) =>
      cells.reduce(
        (line, cell, index) => line + delimiters[(index - 1) % delimiters.length] + cell,
      );

    const columns: Iterator<string, undefined>[] = [];
    // Every - reads from the same place, and takes the line that the others have left.
    let typed: Iterator<string, undefined> | undefined;
    for (const name of names) {
      if (name === '-' && typed) {
        columns.push(typed);
        continue;
      }
      for await (const { text } of sources(context, [name])) {
        const lines = splitLines(text).values();
        if (name === '-') typed = lines;
        columns.push(lines);
      }
    }
    if (columns.length < names.length) return 1;

    if (flags.serial) {
      for (const column of columns) {
        const cells: string[] = [];
        for (let cell = column.next(); !cell.done; cell = column.next()) cells.push(cell.value);
        print(cells.length > 0 ? join(cells) : '');
      }
      return 0;
    }
    for (;;) {
      const cells = columns.map((column) => column.next());
      if (cells.every(({ done }) => done)) return 0;
      print(join(cells.map(({ value }) => value ?? '')));
    }
  },
});
