import { defineAchievement } from '../types.ts';

export default defineAchievement({
  id: 'nine-lives',
  title: 'Nine Lives',
  description: 'Discover all nine secrets.',
  tier: 'legendary',
  counter: 'lives',
  target: 9,
});
