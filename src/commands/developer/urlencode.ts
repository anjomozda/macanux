import { encodePercent } from '../../core/percent.ts';
import { inputLines } from '../_files.ts';
import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'urlencode',
  summary: 'make text safe for addresses',
  since: '0.2.0',
  description:
    'Turns everything that has a meaning in an address into percent signs and numbers. Only letters, digits and - . _ ~ stay as they are. Without a text it encodes every line of standard input.',
  args: [{ name: 'text', optional: true, many: true }],
  flags: {
    form: { short: 'f', summary: 'write a space as +, like web forms do' },
    keep: { short: 'k', type: 'string', value: 'characters', summary: 'leave these alone' },
  },
  examples: [
    { command: 'urlencode "black cat"', note: 'black%20cat' },
    { command: 'urlencode --keep / "pictures/my cat.png"', note: 'a path stays a path' },
    { command: 'ls | urlencode', note: 'line by line' },
  ],
  macan: 'My name needs no encoding.',
  seeAlso: ['base64'],
  async run(context) {
    const { args, flags, print } = context;
    const options = { form: flags.form, keep: flags.keep ?? '' };
    if (args.length > 0) {
      print(encodePercent(args.join(' '), options));
      return;
    }
    for await (const line of inputLines(context, [])) print(encodePercent(line, options));
  },
});
