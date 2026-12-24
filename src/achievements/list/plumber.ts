import { defineAchievement } from '../types.ts';

export default defineAchievement({
  id: 'plumber',
  title: 'Plumber',
  description: 'Connect three commands with pipes, without a leak.',
  tier: 'common',
  on: 'line',
  when: ({ commands, status }) => commands >= 3 && status === 0,
});
