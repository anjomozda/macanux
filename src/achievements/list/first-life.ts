import { defineAchievement } from '../types.ts';

export default defineAchievement({
  id: 'first-life',
  title: 'First Life',
  description: 'Find out who fed him first.',
  tier: 'rare',
  hidden: true,
  on: 'life',
  when: ({ number }) => number === 1,
});
