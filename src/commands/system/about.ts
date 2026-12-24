import { wrap } from '../../core/text.ts';
import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'about',
  summary: 'what this is and who made it',
  since: '0.1.0',
  examples: [{ command: 'about', note: 'the short version' }],
  macan: 'It is about me.',
  seeAlso: ['neofetch', 'roadmap', 'changelog'],
  run({ system, print, style, columns }) {
    const width = Math.min(columns, 72);
    const text = (value: string) => wrap(value, width).forEach((line) => print(line));
    print(`${style.bright('MACANUX')} ${system.version}`);
    print(style.muted('Nine lives. Infinite commands.'));
    print();
    text(
      'A small operating system that lives in your browser. It has a real shell, a disk that remembers, and a black cat who was here first.',
    );
    print();
    text('Your files stay in this browser. There is no account, no server and no tracking.');
    print();
    print(`Creator  ${style.bright('Anjo')}`);
    print(`Cat      ${style.bright('Macan')}`);
    print(
      `Source   ${style.link('https://github.com/anjomozda/macanux', 'github.com/anjomozda/macanux')}`,
    );
    print(`Licence  MIT`);
  },
});
