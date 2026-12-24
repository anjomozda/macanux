import { randomInt } from '../../core/random.ts';
import { UsageError } from '../../terminal/errors.ts';
import { defineCommand } from '../types.ts';

const MAX_DICE = 100;
const MAX_SIDES = 1_000_000;

interface Throw {
  count: number;
  sides: number;
  /** Added to the sum. */
  bonus: number;
}

/** `2d6+1`: two dice with six sides, plus one. */
export function parseDice(text: string): Throw {
  const [, count, sides, bonus] = /^(\d*)d(\d+|%)([+-]\d+)?$/i.exec(text) ?? [];
  if (sides === undefined) {
    throw new UsageError(`"${text}" is not a throw. Two ordinary dice are written as 2d6`);
  }
  const result = {
    count: count ? Number(count) : 1,
    sides: sides === '%' ? 100 : Number(sides),
    bonus: Number(bonus ?? 0),
  };
  if (result.count === 0) throw new UsageError('no dice, no luck');
  if (result.count > MAX_DICE) throw new UsageError(`only ${MAX_DICE} dice fit on the table`);
  if (result.sides === 0) throw new UsageError('a die without sides is a philosophical problem');
  if (result.sides > MAX_SIDES) throw new UsageError('that is not a die, that is a ball');
  return result;
}

const PIPS: readonly string[] = ['   ', ' ● ', '●  ', '  ●', '● ●'];

/** The rows of pips on the faces 1 to 6, as positions in `PIPS`. */
const FACES = ['010', '203', '213', '404', '414', '444'];

/** Dice next to each other, drawn with lines. */
export function drawDice(values: readonly number[]): string[] {
  const row = (part: (value: number) => string) => values.map(part).join(' ');
  return [
    row(() => '╭─────╮'),
    ...[0, 1, 2].map((y) => row((value) => `│ ${PIPS[Number(FACES[value - 1]![y])]!} │`)),
    row(() => '╰─────╯'),
  ];
}

const DIE_WIDTH = 8;

export default defineCommand({
  name: 'dice',
  summary: 'roll any dice you can write down',
  since: '0.2.0',
  aliases: ['roll'],
  description:
    'Understands the notation of tabletop games: 2d6 are two dice with six sides, d20 is one with twenty, and 4d6+2 adds two to the sum. d% has a hundred sides. Without anything it rolls one ordinary die.',
  args: [{ name: 'throw', optional: true, many: true, summary: 'like 2d6+1' }],
  examples: [
    { command: 'dice', note: 'one ordinary die' },
    { command: 'dice 2d6+1', note: 'two of them, plus one' },
    { command: 'dice d20 4d8', note: 'for a dragon' },
  ],
  macan: 'I push them off the table. Then we know.',
  run({ args, system, stdout, print, style, columns }) {
    for (const { count, sides, bonus } of (args.length > 0 ? args : ['d6']).map(parseDice)) {
      const values = Array.from({ length: count }, () => randomInt(system.rng, 1, sides));
      const total = values.reduce((sum, value) => sum + value, bonus);
      if (stdout.isTTY && sides === 6 && count * DIE_WIDTH <= columns) {
        for (const line of drawDice(values)) print(style.green(line));
      }
      const name = `${count === 1 ? '' : count}d${sides}`;
      const extra = bonus === 0 ? '' : bonus > 0 ? ` + ${bonus}` : ` - ${-bonus}`;
      const sum = values.length > 1 || extra ? ` = ${style.bold(style.bright(String(total)))}` : '';
      print(`${style.muted(`${name}:`)} ${values.join(' + ')}${extra}${sum}`);
    }
  },
});
