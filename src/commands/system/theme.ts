import { closest } from '../../core/text.ts';
import { table } from '../../terminal/layout.ts';
import { themes } from '../../themes/index.ts';
import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'theme',
  summary: 'change the colour of the phosphor',
  since: '0.1.0',
  args: [{ name: 'name', optional: true, complete: themes.map((theme) => theme.id) }],
  examples: [
    { command: 'theme', note: 'what there is' },
    { command: 'theme moss', note: 'softer, for long nights' },
  ],
  macan: 'Black goes with everything. I would know.',
  seeAlso: ['settings'],
  run({ args, system, print, stderr, style, tty }) {
    const current = system.settings.get().theme;
    const [name] = args;
    if (name === undefined) {
      const rows = themes.map(({ id, summary }) => [
        `${id === current ? style.bright('*') : ' '} ${style.command(`theme ${id}`, style.green(id))}`,
        summary,
      ]);
      for (const line of table(rows, { width: tty?.columns })) print(line);
      return 0;
    }
    const theme = themes.find(({ id }) => id === name.toLowerCase());
    if (!theme) {
      const suggestion = closest(
        name,
        themes.map(({ id }) => id),
      );
      stderr.write(
        `theme: no theme called ${name}.${suggestion ? ` Did you mean ${suggestion}?` : ''}\n`,
      );
      return 1;
    }
    system.settings.set((settings) => ({ ...settings, theme: theme.id }));
    system.events.emit('theme', { id: theme.id });
    print(`${theme.title}. ${theme.summary}.`);
    return 0;
  },
});
