import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'false',
  summary: 'do nothing, unsuccessfully',
  since: '0.1.0',
  examples: [{ command: 'false || echo "plan B"', note: 'run something only after a failure' }],
  seeAlso: ['true'],
  run: () => 1,
});
