import { isHidden } from '../../filesystem/path.ts';
import { defineAchievement } from '../types.ts';

const READERS = ['cat', 'less', 'head', 'tail', 'grep', 'nano'];

export default defineAchievement({
  id: 'curious-cat',
  title: 'Curious Cat',
  description: 'Read a file that did not want to be seen.',
  tier: 'common',
  on: 'exec',
  when: ({ name, args, status }) =>
    status === 0 &&
    READERS.includes(name) &&
    args.some((arg) => isHidden(arg.replace(/^\.\/?/, ''))),
});
