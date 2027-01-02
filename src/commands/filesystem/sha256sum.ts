import { FsError } from '../../filesystem/errors.ts';
import { readAll } from '../../terminal/streams.ts';
import { byteSources, sources, splitLines } from '../_files.ts';
import { defineCommand } from '../types.ts';

const ALGORITHMS: Record<string, { digest: string; digits: number }> = {
  sha1sum: { digest: 'SHA-1', digits: 40 },
  sha256sum: { digest: 'SHA-256', digits: 64 },
  sha512sum: { digest: 'SHA-512', digits: 128 },
};

/** A name with a line break or a backslash would spoil the list, so it is written differently. */
const escape = (name: string): string =>
  name.replace(/[\\\n\r]/g, (sign) => (sign === '\\' ? '\\\\' : sign === '\n' ? '\\n' : '\\r'));

const unescape = (name: string): string =>
  name.replace(/\\([\\nr])/g, (_, sign) => (sign === 'n' ? '\n' : sign === 'r' ? '\r' : '\\'));

async function checksum(digest: string, data: Uint8Array): Promise<string> {
  const bytes = new Uint8Array(await crypto.subtle.digest(digest, new Uint8Array(data)));
  return [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

export default defineCommand({
  name: 'sha256sum',
  aliases: ['sha1sum', 'sha512sum'],
  summary: 'prove that nothing has changed',
  since: '0.2.0',
  description:
    'Prints a checksum of files or standard input, in the same format as on Linux. With --check it reads such a list and tells which files are still the same. sha1sum and sha512sum use the other two algorithms. SHA-1 is old, and only good for finding accidents.',
  args: [{ name: 'file', optional: true, many: true, complete: 'path' }],
  flags: { check: { short: 'c', summary: 'compare the files in a list with their checksums' } },
  examples: [
    { command: 'sha256sum welcome.txt', note: 'the fingerprint of a file' },
    { command: 'echo meow | sha1sum', note: 'from a pipe' },
    {
      command: 'sha256sum welcome.txt > sums; sha256sum --check sums',
      note: 'is it still the same?',
    },
  ],
  macan: 'Change one letter and everything is different. Like my dinner time.',
  seeAlso: ['diff', 'base64', 'hex'],
  async run(context) {
    const { flags, stdin, print, complain, fs, path, stderr, name } = context;
    const { digest, digits } = ALGORITHMS[name] ?? ALGORITHMS['sha256sum']!;
    if (!globalThis.crypto?.subtle) {
      complain('this browser only calculates checksums on a secure connection');
      return;
    }

    if (!flags.check) {
      for await (const { name: file, data } of byteSources(context)) {
        const shown = escape(file);
        print(`${shown === file ? '' : '\\'}${await checksum(digest, data)}  ${shown}`);
      }
      return;
    }

    const line = new RegExp(`^(\\\\?)([\\da-f]{${digits}}) [ *](.+?)\r?$`, 'i');
    const warn = (count: number, one: string, many: string) => {
      if (count > 0) stderr.write(`${name}: WARNING: ${count} ${count === 1 ? one : many}\n`);
    };
    let failed = 0;
    let unreadable = 0;
    let improper = 0;
    let found = 0;

    for await (const list of sources(context)) {
      let here = 0;
      for (const text of splitLines(list.text)) {
        const match = line.exec(text);
        if (!match) {
          if (!/^(#.*)?\r?$/.test(text)) improper++;
          continue;
        }
        here++;
        const [, escaped, expected, written] = match;
        const file = escaped ? unescape(written!) : written!;
        const shown = `${escaped ? '\\' : ''}${written}`;
        let data: Uint8Array;
        try {
          data =
            file === '-'
              ? new TextEncoder().encode(await readAll(stdin))
              : fs.readBytes(path(file));
        } catch (error) {
          if (!(error instanceof FsError)) throw error;
          complain(`${file}: ${error.reason}`);
          print(`${shown}: FAILED open or read`);
          unreadable++;
          continue;
        }
        const same = (await checksum(digest, data)) === expected!.toLowerCase();
        if (!same) failed++;
        print(`${shown}: ${same ? 'OK' : 'FAILED'}`);
      }
      if (here === 0) complain(`${list.name}: no properly formatted checksum lines found`);
      found += here;
    }

    if (found === 0) return 1;
    warn(improper, 'line is improperly formatted', 'lines are improperly formatted');
    warn(unreadable, 'listed file could not be read', 'listed files could not be read');
    warn(failed, 'computed checksum did NOT match', 'computed checksums did NOT match');
    return failed + unreadable > 0 ? 1 : undefined;
  },
});
