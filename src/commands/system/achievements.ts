import { formatDate } from '../../core/dates.ts';
import { plural } from '../../core/text.ts';
import { defineCommand } from '../types.ts';
import { bar } from '../macan/_card.ts';

export default defineCommand({
  name: 'achievements',
  summary: 'see what you have been up to',
  since: '0.1.0',
  description:
    'Lists what you have unlocked and how far you are with the rest. Some achievements are hidden until you find them.',
  flags: { all: { short: 'a', summary: 'also list the ones you do not have yet' } },
  examples: [
    { command: 'achievements', note: 'what you have' },
    { command: 'achievements --all', note: 'and what is missing' },
  ],
  macan: 'I have one: staying asleep through all of this.',
  seeAlso: ['lives', 'sysinfo'],
  run({ flags, system, print, style }) {
    const { achievements } = system;
    const unlocked = achievements.unlocked.get();
    const have = achievements.all.filter(({ id }) => id in unlocked);
    const missing = achievements.all.filter(({ id }) => !(id in unlocked));
    print(style.bright(`${have.length} of ${achievements.all.length} unlocked`));

    for (const { id, title, description } of have) {
      print();
      print(`${style.bright('●')} ${title}  ${style.muted(formatDate(unlocked[id]!, '%d %b %Y'))}`);
      print(`  ${style.muted(description)}`);
    }
    if (!flags.all) {
      print();
      print(
        missing.length === 0
          ? 'There is nothing left. Go outside.'
          : `${plural(missing.length, 'more', 'more')} to find: ${style.command('achievements --all')}`,
      );
      return;
    }
    for (const achievement of missing) {
      const { value, target } = achievements.progress(achievement);
      print();
      print(`${style.dark('○')} ${style.muted(achievement.hidden ? '???' : achievement.title)}`);
      print(`  ${style.muted(achievement.hidden ? 'Hidden.' : achievement.description)}`);
      if (target > 1) print(`  ${bar((value / target) * 100, style, 16)} ${value}/${target}`);
    }
  },
});
