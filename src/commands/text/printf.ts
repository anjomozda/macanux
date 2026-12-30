import { printf } from '../../core/printf.ts';
import { UsageError } from '../../terminal/errors.ts';
import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'printf',
  summary: 'print exactly what you ask for',
  since: '0.2.0',
  description:
    'Puts the arguments into the format: %s text, %b text with escapes, %c one letter, %d a whole number, %x hex, %o octal, %f and %e with a point, %% a percent sign. Flags, width and precision work as usual, for example %-10s and %5.2f. Escapes such as \\n, \\t and \\x41 work. The format is used again while arguments are left. Nothing is added at the end, not even a new line.',
  args: [{ name: 'format' }, { name: 'argument', optional: true, many: true }],
  passthrough: true,
  examples: [
    { command: 'printf "%-10s %5.2f\\n" tuna 3.5', note: 'a price list' },
    { command: 'printf "%s\\n" one two three', note: 'one on every line' },
    { command: 'printf "%d is %x in hex\\n" 255 255', note: 'the same number' },
  ],
  macan: 'You can format it as much as you like. It is still not food.',
  seeAlso: ['echo'],
  run({ args, stdout, stderr, complain }) {
    const [format, ...values] = args[0] === '--' ? args.slice(1) : args;
    if (format === undefined) throw new UsageError('missing <format>');
    const { text, problems, unused } = printf(format, values);
    stdout.write(text);
    for (const problem of problems) complain(problem);
    if (unused.length > 0) stderr.write(`printf: left over, starting at "${unused[0]!}"\n`);
    return undefined;
  },
});
