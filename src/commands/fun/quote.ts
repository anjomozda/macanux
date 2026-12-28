import { pick } from '../../core/random.ts';
import { wrap } from '../../core/text.ts';
import { defineCommand } from '../types.ts';

const DIRECTORY = '/usr/share/quotes';

export interface Quote {
  text: string;
  person: string;
  source: string;
}

/** The text, and below it a line with `-- Person, Source, Year`. */
export function parseQuotes(file: string): Quote[] {
  return file.split(/^%$/m).flatMap((entry) => {
    const [, text, person, source] = /^(.+)\n-- ([^,\n]+), (.+)$/s.exec(entry.trim()) ?? [];
    return text && person && source ? [{ text, person, source }] : [];
  });
}

export default defineCommand({
  name: 'quote',
  summary: 'say something worth remembering',
  since: '0.2.0',
  description: `Quotations by people who have really said them, and where. They are kept in ${DIRECTORY}. With a word you get one that contains it, or one by somebody with that name.`,
  args: [{ name: 'word', optional: true, many: true }],
  examples: [
    { command: 'quote', note: 'one of them' },
    { command: 'quote simplicity', note: 'about something' },
    { command: 'quote ada', note: 'by somebody' },
  ],
  macan: '"Meow." Macan, in the kitchen, every day at five.',
  seeAlso: ['fortune', 'joke'],
  run({ args, fs, system, print, complain, columns, style }) {
    const quotes = fs.readdir(DIRECTORY).flatMap(({ path }) => parseQuotes(fs.readText(path)));
    const word = args.join(' ').trim().toLowerCase();
    const found = quotes.filter(({ text, person }) =>
      `${text}\n${person}`.toLowerCase().includes(word),
    );
    if (found.length === 0) {
      complain(word ? `nobody here has said anything about "${word}"` : 'nobody says anything');
      return;
    }
    const { text, person, source } = pick(system.rng, found);
    const width = Math.min(columns, 76);
    for (const line of wrap(text, width)) print(line);
    const [first = '', ...rest] = wrap(`${person}, ${source}`, width, '    ');
    print(first.replace(person, style.green(person)).replace(/,.*$/, (end) => style.muted(end)));
    for (const line of rest) print(style.muted(line));
  },
});
