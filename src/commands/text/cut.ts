import { UsageError } from '../../terminal/errors.ts';
import { inputLines } from '../_files.ts';
import { defineCommand } from '../types.ts';

type Range = readonly [from: number, to: number];

/** `1,3-5,8-` as ranges that count from 1. */
export function parseRanges(list: string): Range[] {
  return list.split(',').map((part) => {
    const [, from = '', dash, to = ''] = /^(\d*)(-?)(\d*)$/.exec(part) ?? [];
    if (dash === undefined || (!from && !to)) {
      throw new UsageError(`"${part}" is not a position. Use 2, 2-4, 2- or -4`);
    }
    const range: Range = [
      from ? Number(from) : 1,
      to ? Number(to) : dash ? Number.POSITIVE_INFINITY : Number(from),
    ];
    if (range[0] === 0) throw new UsageError('positions start at 1');
    if (range[0] > range[1]) throw new UsageError(`"${part}" ends before it begins`);
    return range;
  });
}

const picks = (ranges: readonly Range[]) => (_: string, index: number) =>
  ranges.some(([from, to]) => index + 1 >= from && index + 1 <= to);

export default defineCommand({
  name: 'cut',
  summary: 'take columns out of text',
  since: '0.2.0',
  description:
    'Prints parts of every line: fields that are separated by a delimiter, or characters by their position. The parts keep their order. A line without the delimiter is printed as it is.',
  args: [{ name: 'file', optional: true, many: true, complete: 'path' }],
  flags: {
    fields: { short: 'f', type: 'string', value: 'list', summary: 'which fields, like 1,3 or 2-' },
    characters: { short: 'c', type: 'string', value: 'list', summary: 'which characters' },
    delimiter: {
      short: 'd',
      type: 'string',
      value: 'text',
      summary: 'what separates fields, a tab if you do not say',
    },
    'only-delimited': { short: 's', summary: 'leave out lines without the delimiter' },
  },
  examples: [
    {
      command: 'cut -d , -f 1,3 ~/Documents/groceries.csv',
      note: 'the first and the third column',
    },
    { command: 'cut -d : -f 1 /etc/passwd', note: 'who lives here' },
    { command: 'date | cut -c -3', note: 'the first three characters' },
  ],
  macan: 'I cut things too. Ask the sofa.',
  seeAlso: ['sort', 'grep'],
  async run(context) {
    const { flags, print } = context;
    if ((flags.fields === undefined) === (flags.characters === undefined)) {
      throw new UsageError('it needs either --fields or --characters');
    }
    const wanted = picks(parseRanges((flags.fields ?? flags.characters)!));
    const delimiter = (flags.delimiter ?? '\t').replaceAll('\\t', '\t');
    if (delimiter === '') throw new UsageError('the delimiter cannot be empty');

    for await (const line of inputLines(context)) {
      if (flags.characters !== undefined) print([...line].filter(wanted).join(''));
      else if (line.includes(delimiter)) {
        print(line.split(delimiter).filter(wanted).join(delimiter));
      } else if (!flags['only-delimited']) print(line);
    }
  },
});
