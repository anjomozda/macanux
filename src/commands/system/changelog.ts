import text from '../../../CHANGELOG.md?raw';
import { wrap } from '../../core/text.ts';
import { defineCommand } from '../types.ts';

interface Release {
  title: string;
  body: string[];
}

/** Splits the changelog of the project into releases. */
export function parseChangelog(markdown: string): Release[] {
  const releases: Release[] = [];
  for (const line of markdown.split('\n')) {
    const title = /^## (.+)$/.exec(line)?.[1];
    if (title) releases.push({ title: title.replace(/[[\]]/g, ''), body: [] });
    else if (!/^\[[^\]]+\]: /.test(line)) releases.at(-1)?.body.push(line);
  }
  return releases.filter(({ body }) => body.some((line) => line.startsWith('- ')));
}

export default defineCommand({
  name: 'changelog',
  summary: 'see what has changed lately',
  since: '0.1.0',
  description: 'Shows the latest release. A number shows that many of them.',
  args: [{ name: 'count', optional: true, summary: 'how many releases' }],
  examples: [{ command: 'changelog', note: 'what is new' }],
  macan: 'Nothing about me changes.',
  seeAlso: ['roadmap', 'version'],
  run({ args, print, style, columns }) {
    const width = Math.min(columns, 76);
    const count = Math.max(1, Number(args[0]) || 1);
    for (const [index, { title, body }] of parseChangelog(text).slice(0, count).entries()) {
      if (index > 0) print();
      print(style.bright(title));
      // Lines that belong to one bullet are joined again before they are wrapped.
      const blocks = body
        .join('\n')
        .replace(/\n {2,}/g, ' ')
        .split('\n')
        .filter(Boolean);
      for (const block of blocks) {
        const heading = /^### (.+)$/.exec(block)?.[1];
        if (heading) print(style.muted(heading));
        else {
          const item = block.replace(/^- /, '').replace(/`/g, '');
          for (const [i, line] of wrap(item, width - 4).entries()) {
            print(`${i === 0 ? '  - ' : '    '}${line}`);
          }
        }
      }
    }
  },
});
