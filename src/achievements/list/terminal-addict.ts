import { defineAchievement } from '../types.ts';

export default defineAchievement({
  id: 'terminal-addict',
  title: 'Terminal Addict',
  description: 'Run 1,000 commands.',
  tier: 'legendary',
  counter: 'commands',
  target: 1000,
});
