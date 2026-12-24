import { SLOGAN } from '../../boot/greeting.ts';
import { closest } from '../../core/text.ts';
import { columnize, table } from '../../terminal/layout.ts';
import { helpText } from '../manual.ts';
import { CATEGORIES, defineCommand, type Category } from '../types.ts';

export default defineCommand({
  name: 'help',
  summary: 'show what you can do here',
  since: '0.1.0',
  description:
    'Without an argument it lists every command by category. With a category it explains the commands in it, and with a command it shows how to use that one.',
  args: [
    {
      name: 'topic',
      optional: true,
      summary: 'a command or a category',
      complete: ({ commands }) => [...commands.categories(), ...commands.names()],
    },
  ],
  examples: [
    { command: 'help', note: 'everything at a glance' },
    { command: 'help filesystem', note: 'one category, explained' },
    { command: 'help grep', note: 'one command' },
  ],
  macan: 'You asked for help. That takes courage. I would not know.',
  seeAlso: ['man', 'about'],
  run({ args, system, print, stdout, style, columns, stderr, tty }) {
    const { commands } = system;
    const width = tty?.columns;
    const topic = args[0]?.toLowerCase();

    if (topic === undefined) {
      const title = [style.bright(`Macanux ${system.version}`), style.muted(SLOGAN)];
      for (const line of table([title], { width })) print(line);
      for (const category of commands.categories()) {
        print();
        print(style.command(`help ${category}`, style.bright(CATEGORIES[category])));
        const names = commands.list({ category }).map(({ name }) => style.command(name));
        for (const line of columnize(names, Math.min(columns, 80) - 2, 3)) print(`  ${line}`);
      }
      print();
      const hints = [
        ['help <command>', 'how to use it'],
        ['man <command>', 'all about it'],
        ['Tab', 'finish a word'],
        ['Ctrl+R', 'search what you typed before'],
        ['Ctrl+C', 'stop whatever is running'],
      ];
      for (const line of table(
        hints.map(([key, text]) => [`  ${style.green(key!)}`, style.muted(text!)]),
        { width },
      )) {
        print(line);
      }
      return 0;
    }

    const command = commands.get(topic);
    if (command) {
      stdout.write(helpText(command, style, columns));
      return 0;
    }
    if (Object.hasOwn(CATEGORIES, topic)) {
      const category = topic as Category;
      print(style.bright(CATEGORIES[category]));
      const rows = commands
        .list({ category })
        .map(({ name, summary }) => [`  ${style.command(name, style.green(name))}`, summary]);
      for (const line of table(rows, { width })) print(line);
      return 0;
    }
    const suggestion = closest(topic, [...commands.names(), ...commands.categories()]);
    stderr.write(
      `help: nothing about "${topic}".${suggestion ? ` Did you mean ${suggestion}?` : ''}\n`,
    );
    return 1;
  },
});
