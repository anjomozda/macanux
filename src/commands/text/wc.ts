import { table } from '../../terminal/layout.ts';
import { sources } from '../_files.ts';
import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'wc',
  summary: 'count lines, words and characters',
  since: '0.1.0',
  description:
    'Prints the number of lines, words and characters, in that order. No, it does not stand for that.',
  args: [{ name: 'file', optional: true, many: true, complete: 'path' }],
  flags: {
    lines: { short: 'l', summary: 'only lines' },
    words: { short: 'w', summary: 'only words' },
    chars: { short: 'm', summary: 'only characters' },
  },
  examples: [
    { command: 'wc welcome.txt', note: 'all three' },
    { command: 'ls ~ | wc -l', note: 'how many things are at home' },
  ],
  macan: 'My counter has one entry: how many times you were late with dinner.',
  seeAlso: ['grep', 'sort'],
  async run(context) {
    const { args, flags, print } = context;
    const all = !flags.lines && !flags.words && !flags.chars;
    const rows: { name: string; counts: number[] }[] = [];
    for await (const { name, text } of sources(context)) {
      const counts: number[] = [];
      if (all || flags.lines) counts.push(text.split('\n').length - 1);
      if (all || flags.words) counts.push(text.split(/\s+/).filter(Boolean).length);
      if (all || flags.chars) counts.push([...text].length);
      rows.push({ name, counts });
    }
    if (rows.length > 1) {
      const total = rows[0]!.counts.map((_, i) =>
        rows.reduce((sum, { counts }) => sum + counts[i]!, 0),
      );
      rows.push({ name: 'total', counts: total });
    }
    const cells = rows.map(({ name, counts }) =>
      args.length === 0 ? counts.map(String) : [...counts.map(String), name],
    );
    const align = rows[0]?.counts.map(() => 'right' as const) ?? [];
    for (const line of table(cells, { align })) print(line);
  },
});
