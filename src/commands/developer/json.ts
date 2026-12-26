import {
  JsonError,
  parseJson,
  parsePath,
  printJson,
  step,
  type Json,
  type JsonStyle,
} from '../../core/json.ts';
import { closest, plural } from '../../core/text.ts';
import type { Style } from '../../terminal/ansi.ts';
import { sources } from '../_files.ts';
import { defineCommand } from '../types.ts';

const paint = (style: Style): JsonStyle => ({
  key: style.green,
  value: style.bright,
  text: style.text,
  sign: style.muted,
});

/** Says what there is instead of what somebody was looking for. */
function whatElse(node: Json, name: string): string {
  if (node.kind === 'array')
    return `there are ${plural(node.items.length, 'entry', 'entries')}, starting at 0`;
  if (node.kind !== 'object') return 'there is nothing below this value';
  const keys = node.entries.map(([key]) => key);
  const suggestion = closest(name, keys);
  if (suggestion) return `did you mean ${suggestion}?`;
  return keys.length > 0 && keys.length <= 8 ? `there is ${keys.join(', ')}` : 'no such name';
}

/** Where a character is, for people: counted from 1, together with the line it is in. */
function locate(source: string, position: number) {
  const before = source.slice(0, position).split('\n');
  const column = before.at(-1)!.length;
  const text = source.split('\n')[before.length - 1]!;
  const from = Math.max(0, column - 30);
  return {
    line: before.length,
    column,
    shown: text.slice(from, column + 30),
    arrow: column - from,
  };
}

export default defineCommand({
  name: 'json',
  summary: 'make JSON readable, small or useful',
  since: '0.2.0',
  description:
    'Formats JSON from a file or from standard input, and says where the mistake is when there is one. With a path such as users.0.name it prints only that part. Text found that way comes without quotes, ready for the next command.',
  args: [
    { name: 'file', optional: true, complete: 'path' },
    { name: 'path', optional: true, summary: 'like scripts.test or users[0].name' },
  ],
  flags: {
    compact: { short: 'c', summary: 'everything in one line' },
    sort: { short: 's', summary: 'sort the names' },
  },
  examples: [
    { command: 'echo \'{"cat":"Macan","lives":9}\' | json', note: 'readable' },
    { command: 'echo \'{"cat":"Macan"}\' | json .cat', note: 'one part of it' },
  ],
  macan: 'Brackets inside of brackets. Like boxes inside of boxes. I approve.',
  seeAlso: ['grep'],
  async run(context) {
    const { args, flags, fs, path, stdin, stdout, stderr, print, complain, style } = context;
    let [file, wanted] = args;
    // With only one argument, it is a path when something comes through a pipe.
    if (file !== undefined && wanted === undefined && !stdin.isTTY && !fs.exists(path(file))) {
      if (file.startsWith('.') || !file.includes('/')) [file, wanted] = [undefined, file];
    }

    for await (const { text } of sources(context, file === undefined ? [] : [file])) {
      let node: Json;
      try {
        node = parseJson(text);
      } catch (error) {
        if (!(error instanceof JsonError)) throw error;
        const { line, column, shown, arrow } = locate(text, error.position);
        complain(`line ${line}, column ${column + 1}: ${error.message}`);
        if (shown.trim()) stderr.write(`  ${shown}\n  ${' '.repeat(arrow)}${style.error('^')}\n`);
        continue;
      }

      let done = '';
      let steps: string[] = [];
      try {
        steps = parsePath(wanted ?? '.');
      } catch (error) {
        if (!(error instanceof JsonError)) throw error;
        complain(`"${wanted ?? ''}" is not a path. A path looks like users.0.name`);
        continue;
      }
      let missing = false;
      for (const name of steps) {
        const below = step(node, name);
        if (!below) {
          complain(`${done || 'here'} has no "${name}", ${whatElse(node, name)}`);
          missing = true;
          break;
        }
        node = below;
        done = done ? `${done}.${name}` : name;
      }
      if (missing) continue;
      if (steps.length > 0 && node.kind === 'string') print(node.value);
      else print(printJson(node, { ...flags, ...(stdout.isTTY ? { style: paint(style) } : {}) }));
    }
  },
});
