import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'true',
  summary: 'do nothing, successfully',
  since: '0.1.0',
  examples: [{ command: 'true && echo "it worked"', note: 'the easiest success of the day' }],
  macan: 'My role model.',
  seeAlso: ['false'],
  run: () => 0,
});
