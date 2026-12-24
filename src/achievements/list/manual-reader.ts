import { defineAchievement } from '../types.ts';

export default defineAchievement({
  id: 'manual-reader',
  title: 'Read The Friendly Manual',
  description: 'Open 10 manual pages.',
  tier: 'rare',
  counter: 'command.man',
  target: 10,
});
