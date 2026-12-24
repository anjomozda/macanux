import { UsageError } from '../../terminal/errors.ts';
import { defineCommand } from '../types.ts';

const UNITS: Record<string, number> = { s: 1, m: 60, h: 3600 };

export default defineCommand({
  name: 'sleep',
  summary: 'put the machine to sleep, or wait',
  since: '0.1.0',
  description:
    'Alone, it dims the screen until you press a key. With a duration it only waits that long, which is useful between two other commands.',
  args: [{ name: 'duration', optional: true, summary: 'seconds, or a number with s, m or h' }],
  examples: [
    { command: 'sleep', note: 'lights out', interactive: true },
    { command: 'sleep 0.1 && echo done', note: 'wait, then go on' },
  ],
  macan: 'The best command. No notes.',
  seeAlso: ['shutdown', 'nap'],
  async run({ args, system, sleep }) {
    const [duration] = args;
    if (duration === undefined) {
      system.sleep();
      return;
    }
    const [, amount, unit = 's'] = /^(\d+(?:\.\d+)?|\.\d+)([smh])?$/.exec(duration) ?? [];
    if (amount === undefined) throw new UsageError(`"${duration}" is not a duration`);
    await sleep(Math.min(Number(amount) * UNITS[unit]! * 1000, 2 ** 31 - 1));
  },
});
