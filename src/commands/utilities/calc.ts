import { evaluate, ExpressionError, formatNumber, FUNCTION_NAMES } from '../../core/expression.ts';
import { readLines } from '../../terminal/streams.ts';
import { defineCommand } from '../types.ts';

/** How much of a long line is shown around a mistake. */
const CONTEXT = 30;

export default defineCommand({
  name: 'calc',
  summary: 'work something out',
  since: '0.2.0',
  description: [
    'Understands + - * / % ^ and brackets, and no quotes are needed. Without an expression it reads one from every line of standard input.',
    '',
    `Functions: ${FUNCTION_NAMES.join(', ')}`,
    'Constants: pi, tau, e, phi',
    '',
    'Angles are in radians. sin(rad(30)) takes degrees. log is the one with base 10, ln the natural one.',
  ].join('\n'),
  literal: true,
  passthrough: true,
  args: [{ name: 'expression', optional: true, many: true }],
  examples: [
    { command: 'calc 2 * (3 + 4)', note: 'brackets first' },
    { command: 'calc sqrt(3^2 + 4^2)', note: 'functions can hold anything' },
    { command: 'echo "0.1 + 0.2" | calc', note: 'from a pipe, one line at a time' },
  ],
  macan: 'The answer is fish. The rest is arithmetic.',
  async run({ args, stdin, stderr, print, complain, style }) {
    const answer = (source: string) => {
      try {
        print(formatNumber(evaluate(source)));
      } catch (error) {
        if (!(error instanceof ExpressionError)) throw error;
        complain(error.message);
        const from = Math.max(0, error.position - CONTEXT);
        const shown = source.slice(from, error.position + CONTEXT);
        if (shown.trim() === '') return;
        const arrow = ' '.repeat(error.position - from) + style.error('^');
        stderr.write(`  ${shown}\n  ${arrow}\n`);
      }
    };
    if (args.length > 0) {
      answer(args.join(' '));
      return;
    }
    for await (const line of readLines(stdin)) if (line.trim()) answer(line);
  },
});
