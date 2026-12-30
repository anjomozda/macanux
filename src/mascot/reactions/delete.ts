import type { SystemEvents } from '../../core/events.ts';
import { isInside, joinPath, resolvePath } from '../../filesystem/path.ts';
import { defineReactions } from '../types.ts';

/** What rm was asked to remove: everything that is not an option. */
function targets(args: readonly string[]): string[] {
  if (args.includes('--help') || args.includes('--version')) return [];
  const end = args.indexOf('--');
  const before = end === -1 ? args : args.slice(0, end);
  const after = end === -1 ? [] : args.slice(end + 1);
  return [...before.filter((arg) => !arg.startsWith('-')), ...after];
}

const emptied = ({ name, args }: SystemEvents['exec']): boolean =>
  name === 'trash' && args[0] === 'empty' && !args.includes('--help');

const ONE = ['One less thing. I will allow it.', 'Gone. I was not using it. Yet.'];
const MANY = [
  'That was a lot of things. What did they do to you.',
  'Spring cleaning. Which one of them knew too much.',
];
const HIS = [
  'That was in my directory. I had it where I wanted it.',
  'You deleted something of mine. I am taking notes.',
];
const TRASHED = ['The trash is empty. I was going to sit in there.', 'No way back now. Bold.'];

export default defineReactions('exec', [
  {
    when: ({ event }) =>
      event.status === 0 &&
      (emptied(event) || (event.name === 'rm' && targets(event.args).length > 0)),
    // However many commands of a line delete something, he speaks once.
    cooldown: 5,
    say: ({ event, system }) => {
      const { macan } = system;
      if (emptied(event)) {
        macan.strike('looking');
        return macan.choose(TRASHED);
      }
      const paths = targets(event.args).map((path) => resolvePath(event.cwd, path, event.home));
      if (paths.some((path) => isInside(joinPath(event.home, '.macan'), path))) {
        macan.strike('angry');
        return macan.choose(HIS);
      }
      if (paths.length === 1) return macan.choose(ONE);
      macan.strike('looking');
      return macan.choose(MANY);
    },
  },
]);
