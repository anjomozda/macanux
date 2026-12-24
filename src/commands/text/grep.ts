import { FsError } from '../../filesystem/errors.ts';
import { UsageError } from '../../terminal/errors.ts';
import { readLines } from '../../terminal/streams.ts';
import { splitLines } from '../_files.ts';
import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'grep',
  summary: 'find lines that match a pattern',
  since: '0.1.0',
  description:
    'Prints every line that contains the pattern, which is a regular expression. The status is 1 when nothing was found, so it can be used with && and ||.',
  args: [{ name: 'pattern' }, { name: 'file', optional: true, many: true, complete: 'path' }],
  flags: {
    'ignore-case': { short: 'i', summary: 'upper and lower case are the same' },
    number: { short: 'n', summary: 'show line numbers' },
    recursive: { short: 'r', summary: 'search everything below a directory' },
    invert: { short: 'v', summary: 'lines that do not match' },
    count: { short: 'c', summary: 'only count them' },
    files: { short: 'l', summary: 'only the names of files with a match' },
    word: { short: 'w', summary: 'whole words only' },
    fixed: { short: 'F', summary: 'the pattern is plain text' },
    only: { short: 'o', summary: 'only the part that matches' },
  },
  examples: [
    { command: 'grep cat welcome.txt', note: 'lines with a word' },
    { command: 'grep -rn "macan" ~/Documents', note: 'everywhere, with line numbers' },
    { command: 'cat /etc/passwd | grep -c retired', note: 'count what comes through a pipe' },
  ],
  macan: 'I also find things. Under the couch.',
  seeAlso: ['find', 'sort', 'wc'],
  async run({ args, flags, fs, path, stdin, stdout, print, complain, style }) {
    const [pattern = '', ...names] = args;
    let source = flags.fixed ? pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') : pattern;
    if (flags.word) source = `\\b(?:${source})\\b`;
    let expression: RegExp;
    try {
      expression = new RegExp(source, flags['ignore-case'] ? 'gi' : 'g');
    } catch {
      throw new UsageError(`"${pattern}" is not a valid pattern. Use -F for plain text`);
    }

    const files: string[] = [];
    for (const name of flags.recursive && names.length === 0 ? ['.'] : names) {
      const target = path(name);
      if (!fs.isDir(target)) files.push(name);
      else if (!flags.recursive) complain(`${name}: is a directory. Use -r to search it`);
      else {
        for (const stat of fs.walk(target)) {
          if (stat.kind === 'file')
            files.push(name.replace(/\/$/, '') + stat.path.slice(target.length));
        }
      }
    }
    const labelled = names.length > 1 || flags.recursive;
    let found = false;

    const search = async (lines: Iterable<string> | AsyncIterable<string>, name: string) => {
      let count = 0;
      let number = 0;
      const label = labelled ? `${style.muted(name)}:` : '';
      for await (const line of lines) {
        number++;
        const matches = [...line.matchAll(expression)];
        if (matches.length > 0 === flags.invert) continue;
        found = true;
        count++;
        if (flags.files) break;
        if (flags.count) continue;
        const where = label + (flags.number ? `${style.muted(String(number))}:` : '');
        if (flags.only && !flags.invert) {
          for (const [text] of matches) if (text) print(where + style.bright(text));
        } else {
          const marked =
            stdout.isTTY && !flags.invert
              ? line.replace(expression, (text) => style.bold(style.bright(text)))
              : line;
          print(where + marked);
        }
      }
      if (flags.files && count > 0) print(name);
      else if (flags.count) print(`${label}${count}`);
    };

    if (names.length === 0 && !flags.recursive) {
      await search(readLines(stdin), '(input)');
    } else {
      for (const name of files) {
        try {
          await search(splitLines(fs.readText(path(name))), name);
        } catch (error) {
          if (!(error instanceof FsError)) throw error;
          complain(`${name}: ${error.reason}`);
        }
      }
    }
    if (!found) return 1;
  },
});
