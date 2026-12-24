import { humanDuration, humanSize, plural } from '../../core/text.ts';
import { toBlocks, trim } from '../../mascot/blocks.ts';
import { PORTRAIT } from '../../mascot/sprites.ts';
import { themeById } from '../../themes/index.ts';
import type { Color } from '../../terminal/ansi.ts';
import { table } from '../../terminal/layout.ts';
import { defineCommand } from '../types.ts';
import { beside } from '../macan/_card.ts';

const SWATCHES: readonly Color[] = ['dark', 'muted', 'green', 'bright', 'text', 'warning', 'error'];

export default defineCommand({
  name: 'neofetch',
  summary: 'show the machine from its best side',
  since: '0.1.0',
  aliases: ['fastfetch'],
  description:
    'Shows Macan next to the facts about this machine. All of them are real, except for his opinion of them.',
  examples: [{ command: 'neofetch', note: 'made for screenshots' }],
  macan: 'My good side. Which is all of them.',
  seeAlso: ['sysinfo', 'uname', 'about'],
  run({ system, shell, fs, print, style, columns }) {
    const { host, commands, settings, macan } = system;
    const theme = themeById(settings.get().theme);
    const title = `${fs.actor}@${shell.variable('HOSTNAME') ?? 'macanux'}`;
    const facts: [string, string][] = [
      ['OS', `Macanux ${system.version}`],
      ['Host', `${host.browser} on ${host.platform}`],
      ['Kernel', `macan ${__BUILD_ID__}`],
      ['Uptime', humanDuration(system.uptime)],
      ['Commands', String(commands.list().length)],
      ['Shell', 'msh'],
      ['Screen', host.resolution()],
      ['Theme', theme.title],
      ['Font', 'JetBrains Mono'],
    ];
    if (host.cores !== undefined) facts.push(['CPU', plural(host.cores, 'core')]);
    if (host.memory !== undefined) facts.push(['Memory', `${host.memory} GB or more`]);
    facts.push(['Disk', `${humanSize(fs.used)} of ${humanSize(fs.capacity)}`], ['Cat', macan.mood]);

    const lines = [
      style.bright(title),
      style.dark('-'.repeat(title.length)),
      ...table(facts.map(([label, value]) => [style.green(label), value])),
      '',
      SWATCHES.map((color) => style[color]('██')).join(''),
    ];
    const pixels = trim(PORTRAIT);
    print();
    for (const line of beside(toBlocks(pixels, style), pixels[0]!.length, lines, columns))
      print(line);
    print();
  },
});
