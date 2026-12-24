import { defineAchievement } from '../types.ts';

export default defineAchievement({
  id: 'root-access',
  title: 'Root Access',
  description: 'Be granted root by the administrator.',
  tier: 'rare',
  hidden: true,
  on: 'sudo',
  when: ({ granted }) => granted,
});
