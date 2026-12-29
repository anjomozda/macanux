import { defineAchievement } from '../types.ts';

export default defineAchievement({
  id: 'clean-paws',
  title: 'Clean Paws',
  description: 'Empty the trash. With something in it.',
  tier: 'common',
  counter: 'trash.emptied',
  target: 1,
});
