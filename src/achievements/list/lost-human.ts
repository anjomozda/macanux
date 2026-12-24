import { defineAchievement } from '../types.ts';

export default defineAchievement({
  id: 'lost-human',
  title: 'Lost Human',
  description: 'Try 10 commands that do not exist.',
  tier: 'common',
  counter: 'commands.unknown',
  target: 10,
});
