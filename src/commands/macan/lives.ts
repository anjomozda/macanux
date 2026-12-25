import { wrap } from '../../core/text.ts';
import { chapters, LIVES } from '../../story/index.ts';
import { UsageError } from '../../terminal/errors.ts';
import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'lives',
  summary: 'see which of his nine lives you know about',
  since: '0.1.0',
  description:
    'Macan had eight machines before this one. He does not talk about it, but he leaves things lying around. A life that you have found can be read again with its number.',
  args: [{ name: 'number', optional: true, summary: '1 to 9' }],
  examples: [
    { command: 'lives', note: 'what you know so far' },
    { command: 'lives 1', note: 'read one again', status: 1 },
  ],
  macan: 'Some things are hidden for a reason. Look closer.',
  seeAlso: ['macan'],
  run({ args, system, print, style, stderr, columns }) {
    const { found, hint } = system.lives;
    if (args[0] !== undefined) {
      const number = Number(args[0]);
      if (!Number.isInteger(number) || number < 1 || number > LIVES) {
        throw new UsageError(`he has lives from 1 to ${LIVES}`);
      }
      const chapter = chapters.find(({ life }) => life === number);
      if (!chapter || !found.includes(number)) {
        stderr.write(
          `Macan pretends not to have heard you. You have not found life ${number} yet.\n`,
        );
        return 1;
      }
      print(style.bright(`Life ${number}: ${chapter.title}`));
      print(style.muted(chapter.setting));
      print();
      for (const paragraph of chapter.text.split('\n\n')) {
        for (const line of wrap(paragraph.replaceAll('\n', ' '), Math.min(columns, 72)))
          print(line);
        print();
      }
      return 0;
    }
    for (let number = 1; number <= LIVES; number++) {
      const chapter = chapters.find(({ life }) => life === number);
      const known = chapter && found.includes(number);
      print(
        known
          ? `${style.bright('●')} ${style.command(`lives ${number}`, `Life ${number}`)}  ${chapter.title}`
          : `${style.dark('○')} ${style.muted(`Life ${number}  ${chapter ? 'he has left a trace' : 'not remembered yet'}`)}`,
      );
    }
    if (hint) {
      print();
      for (const line of wrap(hint, columns)) print(style.muted(line));
    }
    return 0;
  },
});
