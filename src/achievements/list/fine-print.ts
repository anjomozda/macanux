import { defineAchievement } from '../types.ts';

export default defineAchievement({
  id: 'fine-print',
  title: 'Fine Print',
  description: 'Read the manual pages of 5 commands you have never used.',
  tier: 'common',
  counter: 'manual.unused',
  target: 5,
});
