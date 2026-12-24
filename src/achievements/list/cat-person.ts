import { defineAchievement } from '../types.ts';

export default defineAchievement({
  id: 'cat-person',
  title: 'Cat Person',
  description: 'Pet Macan 10 times.',
  tier: 'common',
  counter: 'macan.pet',
  target: 10,
});
