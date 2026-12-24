import { attempt } from '../_files.ts';
import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'touch',
  summary: 'create an empty file, or make one look fresh',
  since: '0.1.0',
  description:
    'Creates files that do not exist yet. For existing files it sets the time of the last change to now.',
  args: [{ name: 'file', many: true, complete: 'path' }],
  examples: [
    { command: 'touch notes.txt', note: 'an empty file' },
    { command: 'touch day-{1..3}.txt', note: 'three of them' },
  ],
  macan: 'Touch my things and I touch yours. With claws.',
  seeAlso: ['nano', 'rm'],
  run(context) {
    for (const name of context.args) {
      attempt(context, name, () => context.fs.touch(context.path(name)));
    }
  },
});
