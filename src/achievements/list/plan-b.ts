import { defineAchievement } from '../types.ts';

export default defineAchievement({
  id: 'plan-b',
  title: 'Plan B',
  description: 'Make a backup before you need one.',
  tier: 'common',
  on: 'exec',
  when: ({ name, status }) => name === 'backup' && status === 0,
});
