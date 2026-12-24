import { defineAchievement } from '../types.ts';

export default defineAchievement({
  id: 'hello-world',
  title: 'Hello World',
  description: 'Run your first command.',
  tier: 'common',
  counter: 'commands',
  target: 1,
});
