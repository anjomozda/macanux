import { closest } from '../../core/text.ts';
import {
  convert,
  findUnit,
  formatAmount,
  inBasics,
  KINDS,
  unitNames,
  type Unit,
} from '../../core/units.ts';
import { UsageError } from '../../terminal/errors.ts';
import { columnize } from '../../terminal/layout.ts';
import { defineCommand } from '../types.ts';

const fits = (unit: Unit): string => {
  const others = KINDS[unit.kind].filter((other) => other !== unit).map(({ short }) => short);
  return `${unit.short} fits with ${others.join(', ')}`;
};

function unknown(name: string): UsageError {
  const likely = closest(name, unitNames);
  return new UsageError(
    `"${name}" is not a unit I know. ${likely ? `Did you mean "${likely}"?` : 'See convert --list'}`,
  );
}

/** Takes the number off the front. Without one it is 1. */
function amountOf(words: string[]): number {
  const [first = ''] = words;
  const [, digits, rest = ''] = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)(.*)$/i.exec(first) ?? [];
  if (digits === undefined) return 1;
  if (/^[\d.,/]/.test(rest)) {
    const comma = rest.startsWith(',') ? '. The decimal sign is a point' : '';
    throw new UsageError(`"${first}" is not a number${comma}`);
  }
  words.splice(0, 1, ...(rest ? [rest] : []));
  return Number(digits);
}

/** Finds the two units in a row of words. Some of them have a name with several words. */
function pairOf(words: readonly string[]): [Unit, Unit] {
  const to = words.findIndex((word) => word.toLowerCase() === 'to');
  const splits =
    to > 0
      ? [[words.slice(0, to), words.slice(to + 1)]]
      : words.slice(1).map((_, i) => [words.slice(0, i + 1), words.slice(i + 1)]);
  const names = splits.map((parts) => parts.map((part) => part.join(' ')));
  const pairs = names.map((pair) => pair.map(findUnit));
  const pair = pairs.find(([from, into]) => from && into);
  if (pair) return [pair[0]!, pair[1]!];

  const whole = findUnit((to > 0 ? words.slice(0, to) : words).join(' '));
  const half = names.find((_, i) => pairs[i]!.some(Boolean));
  if (whole && !half?.[1]) throw new UsageError(`into what? ${fits(whole)}`);
  throw unknown(half ? half.find((name) => !findUnit(name))! : words[0]!);
}

export default defineCommand({
  name: 'convert',
  summary: 'turn miles into kilometres, and more',
  since: '0.2.0',
  description:
    'Give it an amount, a unit, and the unit you want instead. It knows length, weight, temperature, volume, speed, area, data and time, in singular, plural and the usual short forms. Spoons, cups, pints and gallons are American.',
  args: [
    {
      name: 'what',
      optional: true,
      many: true,
      summary: 'an amount and two units',
      complete: unitNames,
    },
  ],
  flags: { list: { short: 'l', summary: 'all units it knows' } },
  // A number may begin with a minus.
  passthrough: true,
  examples: [
    { command: 'convert 5 mi km', note: 'miles to kilometres' },
    { command: 'convert 100 f c', note: 'a hot day' },
    { command: 'convert 3 cups to ml', note: 'for the kitchen' },
    { command: 'convert --list', note: 'what fits with what' },
  ],
  macan: 'One bowl is one bowl. There is nothing to convert.',
  seeAlso: ['calc'],
  run({ args, flags, print, style, columns }) {
    if (flags.list) {
      for (const [kind, units] of Object.entries(KINDS)) {
        print(style.bright(kind));
        const names = units.map(({ short, plural }) => `${style.green(short)} ${plural}`);
        for (const line of columnize(names, columns - 2)) print(`  ${line}`);
      }
      return;
    }
    const words = args.join(' ').split(/\s+/).filter(Boolean);
    const amount = amountOf(words);
    if (words.length === 0) throw new UsageError('convert what? Try: convert 5 mi km');
    const [from, to] = pairOf(words);
    if (from.kind !== to.kind) {
      throw new UsageError(
        `${from.plural} are ${from.kind}, and ${to.plural} are ${to.kind}. ${fits(from)}`,
      );
    }
    if (from.kind === 'temperature' && inBasics(amount, from) < -1e-9) {
      throw new UsageError('nothing is colder than -273.15 °C. Not even the kitchen floor');
    }
    const say = (value: number, { name, plural }: Unit) => {
      const text = formatAmount(value);
      return `${text} ${text === '1' ? name : plural}`;
    };
    print(`${say(amount, from)} = ${style.bright(say(convert(amount, from, to), to))}`);
  },
});
