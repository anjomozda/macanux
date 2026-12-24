import { defineAchievement } from '../types.ts';

export default defineAchievement({
  id: 'professional-procrastinator',
  title: 'Professional Procrastinator',
  description: 'Play 25 rounds of anything instead of working.',
  tier: 'rare',
  counter: 'games.played',
  target: 25,
});
