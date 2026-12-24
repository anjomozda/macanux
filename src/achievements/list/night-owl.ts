import { defineAchievement } from '../types.ts';

export default defineAchievement({
  id: 'night-owl',
  title: 'Night Owl',
  description: 'Use the terminal between 2 and 5 in the morning.',
  tier: 'rare',
  on: 'exec',
  when: (_event, system) => {
    const hour = new Date(system.now()).getHours();
    return hour >= 2 && hour < 5;
  },
});
