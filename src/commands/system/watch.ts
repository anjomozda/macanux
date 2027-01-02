import { formatDate } from '../../core/dates.ts';
import { ansi, stripAnsi } from '../../terminal/ansi.ts';
import { PipeClosed, ShellExit, UsageError } from '../../terminal/errors.ts';
import { STATUS } from '../../terminal/shell.ts';
import { Capture, TextInput, type Output } from '../../terminal/streams.ts';
import type { Tty } from '../../terminal/tty.ts';
import { defineCommand, type CommandContext } from '../types.ts';

const DEFAULT_SECONDS = 2;
const SHORTEST = 0.1;
/** How often it looks at the clock, and at whether somebody is there. */
const TICK = 100;
/** More lines than one run may keep, so that an endless command still gets shown. */
const MOST = 500;

/** Keeps what fits, and then closes like a pipe whose reader has seen enough. */
class Page extends Capture {
  full = false;
  #lines = 0;

  override write(text: string): void {
    this.#lines += text.split('\n').length - 1;
    if (this.#lines > MOST || this.text.length > 100_000) {
      this.full = true;
      throw new PipeClosed();
    }
    super.write(text);
  }
}

interface Options {
  seconds: number;
  differences: boolean;
  command: string[];
}

/** Only what stands before the command belongs to watch. The rest belongs to the command. */
function options(args: readonly string[]): Options {
  const rest = [...args];
  const found: Options = { seconds: DEFAULT_SECONDS, differences: false, command: [] };
  while (rest[0] !== undefined && rest[0].length > 1 && rest[0].startsWith('-')) {
    const flag = rest.shift()!;
    if (flag === '--') break;
    if (flag === '-d' || flag === '--differences') {
      found.differences = true;
    } else if (flag.startsWith('-n') || flag === '--interval') {
      const text = (flag.startsWith('-n') && flag.slice(2)) || rest.shift() || '';
      found.seconds = Number(text);
      if (!/^\d*\.?\d+$/.test(text) || found.seconds < SHORTEST) {
        throw new UsageError(`-n needs seconds, at least ${SHORTEST}, not "${text}"`);
      }
    } else {
      throw new UsageError(`unknown option ${flag}`);
    }
  }
  if (rest.length === 0) throw new UsageError('missing <command>');
  found.command = rest;
  return found;
}

/** The screens of commands that are being watched. Another watch on one of them runs once. */
const watched = new WeakSet<Tty>();

/** A screen of the same size for the watched command, without anybody to answer it. */
function stillScreen(tty: Tty, output: Output): Tty {
  const screen: Tty = {
    columns: tty.columns,
    rows: tty.rows,
    ask: async () => null,
    live: () => {
      let last = '';
      return {
        update: (text) => {
          last = text;
        },
        done: () => {
          if (last !== '') output.write(`${last.replace(/\n$/, '')}\n`);
          last = '';
        },
      };
    },
    clear: () => {},
    open: async () => undefined,
  };
  watched.add(screen);
  return screen;
}

/** One run in a copy of the shell, so that nothing like `cd` stays behind. */
async function runOnce(
  { shell, signal }: CommandContext,
  words: readonly string[],
  stdout: Output,
  stderr: Output,
  tty: Tty | undefined,
): Promise<number> {
  const copy = shell.fork();
  // Nobody typed these runs, so they do not count as commands of yours.
  copy.interactive = false;
  const io = { stdin: new TextInput(''), stdout, stderr, signal, ...(tty ? { tty } : {}) };
  try {
    // One argument in quotes is a whole line, with pipes and everything.
    return words.length === 1 ? await copy.run(words[0]!, io) : await copy.exec(words, io);
  } catch (error) {
    if (!(error instanceof ShellExit)) throw error;
    return error.status;
  }
}

/** The lines of some output, with tabs turned into the spaces that they stand for. */
function linesOf(text: string): string[] {
  if (text === '') return [];
  return text
    .replace(/\n$/, '')
    .split('\n')
    .map((line) => {
      const [first = '', ...rest] = line.slice(line.lastIndexOf('\r') + 1).split('\t');
      return rest.reduce((out, part) => {
        const width = 8 - (stripAnsi(out).length % 8);
        return out + ' '.repeat(width) + part;
      }, first);
    });
}

const PIECE = /\u001b(?:\[[\d;]*m|\]8;[^\u001b]*\u001b\\)|[^\u001b]/gu;

/** Marks every character that is not where it was the last time. Colours stay. */
function mark(line: string, before: string): string {
  const old = [...stripAnsi(before)];
  let column = 0;
  return (line.match(PIECE) ?? [])
    .map((piece) => {
      if (piece.startsWith('\u001b')) return piece;
      return old[column++] === piece ? piece : ansi.inverse(piece);
    })
    .join('');
}

export default defineCommand({
  name: 'watch',
  summary: 'run a command again and again',
  since: '0.2.0',
  description: [
    'Runs a command every two seconds and shows the newest output in the same place, with the time of that run, until you press Ctrl+C. It waits while the browser tab is hidden. In quotes the command can be a whole line with pipes. In a pipe or a file it runs only once. Options stand before the command.',
    '',
    '-n <seconds>, --interval <seconds>: how long to wait between two runs',
    '-d, --differences: mark what has changed since the last run',
  ].join('\n'),
  passthrough: true,
  args: [{ name: 'command', optional: true, many: true, complete: 'command' }],
  examples: [
    { command: 'watch -n 5 df', note: 'the disk, every five seconds' },
    { command: 'watch --differences date', note: 'see what moves' },
    { command: 'watch "ls ~ | wc -l"', note: 'a whole line' },
  ],
  macan: 'I watch one thing for hours. It is a wall. It has not updated.',
  seeAlso: ['time', 'sleep'],
  async run(context) {
    const { args, stdout, stderr, style, system, tty, columns, sleep, signal } = context;
    const { seconds, differences, command } = options(args);
    if (!tty || watched.has(tty)) return runOnce(context, command, stdout, stderr, tty);

    const label = `Every ${seconds}s: ${command.join(' ')}`;
    const region = tty.live();
    let previous: string[] | undefined;
    try {
      for (;;) {
        const output = new Page(true);
        const ended = await runOnce(context, command, output, output, stillScreen(tty, output));
        const status = output.full && ended === STATUS.brokenPipe ? STATUS.ok : ended;
        if (signal.aborted) return;

        const at = system.now();
        const time = formatDate(at, '%T');
        const room = Math.max(1, columns - time.length - 2);
        const left = label.length > room ? `${label.slice(0, room - 1)}…` : label.padEnd(room);
        const lines = linesOf(output.text);
        const height = Math.max(1, tty.rows - 4);
        const shown = lines
          .slice(0, height)
          .map((line, i) => (differences && previous ? mark(line, previous[i] ?? '') : line));
        previous = lines;
        const rest = lines.length - shown.length;
        region.update(
          [
            style.muted(`${left}  ${time}`),
            ...shown,
            ...(rest > 0 ? [style.muted(`… and ${rest} more`)] : []),
            ...(status === 0 ? [] : [style.warning(`It ended with status ${status}.`)]),
          ].join('\n'),
        );

        do await sleep(TICK);
        while (system.host.hidden() || Math.abs(system.now() - at) < seconds * 1000);
      }
    } finally {
      region.done();
    }
  },
});
