import { ShellExit, UsageError } from '../../terminal/errors.ts';
import { STATUS } from '../../terminal/shell.ts';
import { readLines, TextInput, type Input } from '../../terminal/streams.ts';
import { defineCommand } from '../types.ts';

/** Arguments that one call gets at most, so that endless input still leads somewhere. */
const MOST = 5000;
/** What xargs itself returns when a call failed. */
const FAILED = 123;

interface Options {
  null: boolean;
  count: number;
  /** The text that each line takes the place of. */
  placeholder: string | undefined;
  command: string[];
}

/** Only what stands before the command belongs to xargs. The rest belongs to the command. */
function options(args: readonly string[]): Options {
  const rest = [...args];
  const found: Options = { null: false, count: MOST, placeholder: undefined, command: [] };
  let counted = false;
  while (rest[0] !== undefined && rest[0].length > 1 && rest[0].startsWith('-')) {
    const flag = rest.shift()!;
    if (flag === '--') break;
    const value = (): string => {
      const next = flag.slice(2) || rest.shift();
      if (!next) throw new UsageError(`${flag.slice(0, 2)} needs a value`);
      return next;
    };
    if (flag === '-0' || flag === '--null') {
      found.null = true;
    } else if (flag.startsWith('-n')) {
      const text = value();
      found.count = Number(text);
      counted = true;
      if (!/^\d+$/.test(text) || found.count < 1) {
        throw new UsageError(`-n needs a whole number from 1, not "${text}"`);
      }
    } else if (flag.startsWith('-I')) {
      found.placeholder = value();
    } else {
      throw new UsageError(`unknown option ${flag}`);
    }
  }
  if (counted && found.placeholder !== undefined) {
    throw new UsageError('-n and -I do not go together');
  }
  found.command = rest.length > 0 ? rest : ['echo'];
  return found;
}

/** The words of one line. Quotes and backslashes keep together what belongs together. */
function words(line: string, whole: boolean): string[] {
  const found: string[] = [];
  let word: string | undefined;
  let quote = '';
  for (let i = 0; i < line.length; i++) {
    const char = line[i]!;
    if (quote) {
      if (char === quote) quote = '';
      else word += char;
    } else if (char === '"' || char === "'") {
      quote = char;
      word ??= '';
    } else if (char === '\\') {
      word = (word ?? '') + (line[++i] ?? '');
    } else if (/\s/.test(char) && !(whole && word !== undefined)) {
      // A whole line only loses the blanks in front of it.
      if (word !== undefined) found.push(word);
      word = undefined;
    } else {
      word = (word ?? '') + char;
    }
  }
  if (quote) throw new UsageError(`a ${quote} is never closed`);
  if (word !== undefined) found.push(word);
  return found;
}

/** What stands between zero bytes, taken exactly as it is. */
async function* records(input: Input): AsyncGenerator<string> {
  let rest = '';
  for (let chunk = await input.read(); chunk !== null; chunk = await input.read()) {
    const parts = (rest + chunk).split('\0');
    rest = parts.pop()!;
    yield* parts;
  }
  if (rest) yield rest;
}

export default defineCommand({
  name: 'xargs',
  summary: 'turn lines into arguments',
  since: '0.2.0',
  description: [
    'Reads words from standard input and runs the command with them, echo when none is named. Spaces and new lines separate the words, quotes and backslashes keep them together. Without any words nothing runs. When a call fails, xargs goes on and ends with status 123.',
    '',
    '-n <count>: at most this many arguments for one call',
    '-I <text>: one call for every line, which takes the place of <text>',
    '-0, --null: words end with a zero byte, as find -print0 writes them',
  ].join('\n'),
  passthrough: true,
  args: [{ name: 'command', optional: true, many: true, complete: 'command' }],
  examples: [
    { command: 'echo one two three | xargs -n 1', note: 'one on every line' },
    { command: 'find ~ -name "*.txt" | xargs wc -l', note: 'count their lines' },
    { command: 'ls ~ | xargs -I {} echo found {}', note: 'one call for each' },
    { command: 'find . -type f -print0 | xargs -0 wc -l', note: 'spaces and all' },
  ],
  macan: 'You argue. I ignore. It takes any number of arguments.',
  seeAlso: ['find', 'echo'],
  async run({ args, shell, stdin, stdout, stderr, signal, tty }) {
    const { null: zero, count, placeholder, command } = options(args);
    let status: number = STATUS.ok;

    /** Runs the command once. False when there is no point in going on. */
    const call = async (words: string[]): Promise<boolean> => {
      // Gives the page time to breathe, and ends here after Ctrl+C.
      await stdout.drain();
      let result: number;
      try {
        // In a copy, so that nothing like `cd` stays behind.
        result = await shell.fork().exec(words, {
          stdin: new TextInput(''),
          stdout,
          stderr,
          signal,
          ...(tty ? { tty } : {}),
        });
      } catch (error) {
        if (!(error instanceof ShellExit)) throw error;
        result = error.status;
      }
      if (result === STATUS.ok) return true;
      const hopeless: number[] = [
        STATUS.notExecutable,
        STATUS.notFound,
        STATUS.interrupted,
        STATUS.brokenPipe,
      ];
      status = hopeless.includes(result) ? result : FAILED;
      return !hopeless.includes(result);
    };

    let waiting: string[] = [];
    for await (const item of zero ? records(stdin) : readLines(stdin)) {
      const found = zero ? [item] : words(item, placeholder !== undefined);
      for (const word of found) {
        if (placeholder !== undefined) {
          const filled = command.map((part) => part.replaceAll(placeholder, () => word));
          if (!(await call(filled))) return status;
          continue;
        }
        waiting.push(word);
        if (waiting.length < count) continue;
        if (!(await call([...command, ...waiting]))) return status;
        waiting = [];
      }
    }
    // Ctrl+C ends the input as well, and then nothing more may run.
    if (waiting.length > 0 && !signal.aborted) await call([...command, ...waiting]);
    return status;
  },
});
