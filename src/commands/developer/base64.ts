import { decodeBase64, encodeBase64 } from '../../core/base64.ts';
import { UsageError } from '../../terminal/errors.ts';
import { attempt, byteSources, textOf } from '../_files.ts';
import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'base64',
  summary: 'encode and decode Base64',
  since: '0.2.0',
  description:
    'Turns any bytes into 64 harmless characters, and back with --decode. It reads a file or standard input. What is not text after decoding, a picture for example, has to go into a file with --output.',
  args: [{ name: 'file', optional: true, complete: 'path' }],
  flags: {
    decode: { short: 'd', summary: 'the way back' },
    url: { short: 'u', summary: 'use the alphabet that is safe in addresses' },
    wrap: {
      short: 'w',
      type: 'number',
      value: 'columns',
      default: 76,
      summary: 'break lines after this many characters, 0 for never',
    },
    output: { short: 'o', type: 'string', value: 'file', summary: 'write into a file' },
  },
  examples: [
    { command: 'echo hello | base64', note: 'from a pipe' },
    { command: 'base64 welcome.txt', note: 'a whole file' },
    { command: 'echo bWVvdw== | base64 --decode', note: 'what does it say?' },
  ],
  macan: 'It is not encryption. I read it in my sleep.',
  async run(context) {
    const { flags, stdout, print, complain, fs, path } = context;
    const { wrap, output } = flags;
    if (wrap < 0 || !Number.isInteger(wrap)) throw new UsageError('--wrap needs a whole number');
    const write = (name: string, data: string | Uint8Array) =>
      attempt(context, name, () => fs.writeFile(path(name), data));

    for await (const { name, data } of byteSources(context)) {
      if (!flags.decode) {
        let encoded = encodeBase64(data);
        if (flags.url)
          encoded = encoded.replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
        const lines =
          wrap === 0 ? [encoded] : (encoded.match(new RegExp(`.{1,${wrap}}`, 'g')) ?? []);
        if (output === undefined) for (const line of lines) print(line);
        else write(output, `${lines.join('\n')}\n`);
        continue;
      }
      const decoded = decodeBase64(textOf(data) ?? '?');
      if (!decoded) {
        complain(name === '-' ? 'this is not Base64' : `${name}: this is not Base64`);
        continue;
      }
      if (output !== undefined) {
        write(output, decoded);
        continue;
      }
      const text = textOf(decoded);
      if (text === undefined) complain('this is not text. Give it a file with --output');
      else stdout.write(stdout.isTTY && text !== '' && !text.endsWith('\n') ? `${text}\n` : text);
    }
  },
});
