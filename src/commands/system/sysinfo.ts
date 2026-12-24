import { humanDuration, humanSize } from '../../core/text.ts';
import { table } from '../../terminal/layout.ts';
import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'sysinfo',
  summary: 'print facts about the browser and the disk',
  since: '0.1.0',
  description:
    'Everything here comes from your browser and stays in it. Where a browser does not tell, it says so.',
  examples: [{ command: 'sysinfo', note: 'useful when you report a bug' }],
  macan: 'It says nothing about the temperature of the laptop. Useless.',
  seeAlso: ['neofetch', 'uname'],
  async run({ system, fs, print, style, tty }) {
    const { host, stats, storage } = system;
    const estimate = await host.storage();
    const unknown = style.muted('not shared by this browser');
    const rows: [string, string][] = [
      ['Macanux', `${system.version} (${__BUILD_ID__})`],
      ['Browser', host.browser],
      ['Platform', host.platform],
      ['Language', host.language],
      ['Time zone', host.timezone],
      ['Window', host.resolution()],
      ['CPU cores', host.cores === undefined ? unknown : String(host.cores)],
      ['Memory', host.memory === undefined ? unknown : `at least ${host.memory} GB`],
      ['Network', host.online() ? 'online' : 'offline, and still working'],
      ['Disk used', `${humanSize(fs.used)} of ${humanSize(fs.capacity)}`],
      [
        'Files saved',
        storage.problem
          ? style.warning('no, only until you close this tab')
          : 'yes, in this browser',
      ],
      [
        'Browser quota',
        estimate ? `${humanSize(estimate.used)} of ${humanSize(estimate.quota)}` : unknown,
      ],
      ['Uptime', humanDuration(system.uptime)],
      ['Boots', String(stats.get('boots'))],
      ['Commands run', String(stats.get('commands'))],
    ];
    for (const line of table(
      rows.map(([label, value]) => [style.green(label), value]),
      { width: tty?.columns },
    ))
      print(line);
  },
});
