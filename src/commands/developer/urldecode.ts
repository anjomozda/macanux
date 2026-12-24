import { decodePercent } from '../../core/percent.ts';
import { inputLines } from '../_files.ts';
import { defineCommand } from '../types.ts';

/** The part between the question mark and the hash of an address, or everything without one. */
const queryOf = (address: string): string => /\?([^#]*)/.exec(address)?.[1] ?? address;

export default defineCommand({
  name: 'urldecode',
  summary: 'make addresses readable again',
  since: '0.2.0',
  description:
    'Turns percent signs and numbers back into characters. With --query it takes a whole address apart and lists what is behind the question mark. Without a text it decodes every line of standard input.',
  args: [{ name: 'text', optional: true, many: true }],
  flags: {
    form: { short: 'f', summary: 'read a + as a space, like web forms do' },
    query: { short: 'q', summary: 'list the parameters of an address' },
  },
  examples: [
    { command: 'urldecode black%20cat', note: 'black cat' },
    {
      command: 'urldecode --query "https://example.com/?q=black+cat&page=2"',
      note: 'what does this address ask for?',
    },
    { command: 'urlencode "50 % off" | urldecode', note: 'there and back' },
  ],
  macan: '%4D%65%6F%77.',
  seeAlso: ['urlencode', 'base64'],
  async run(context) {
    const { args, flags, print, complain, style } = context;
    const broken = new Set<string>();
    const decode = (text: string, form = flags.form) => {
      const result = decodePercent(text, { form });
      for (const part of result.broken) broken.add(part);
      return result.text;
    };
    const show = (line: string) => {
      if (!flags.query) {
        print(decode(line));
        return;
      }
      for (const part of queryOf(line).split('&').filter(Boolean)) {
        const [, name = '', sign = '', value = ''] = /^([^=]*)(=?)(.*)$/s.exec(part) ?? [];
        print(`${style.green(decode(name, true))}${style.muted(sign)}${decode(value, true)}`);
      }
    };
    if (args.length > 0) show(args.join(' '));
    else for await (const line of inputLines(context, [])) show(line);
    for (const part of broken) complain(`"${part}" means nothing, so it stays as it is`);
  },
});
