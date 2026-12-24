import milestones from '../../../roadmap/milestones.json';
import { wrap } from '../../core/text.ts';
import { table } from '../../terminal/layout.ts';
import { defineCommand } from '../types.ts';

const release = (version: string): number => {
  const [major = 0, minor = 0] = version.split('.').map(Number);
  return major * 1000 + minor;
};

export default defineCommand({
  name: 'roadmap',
  summary: 'see what is planned for this machine',
  since: '0.1.0',
  description:
    'Shows the current life in detail and the next ones at a glance. A version number shows that one.',
  args: [{ name: 'version', optional: true, complete: milestones.map(({ version }) => version) }],
  examples: [
    { command: 'roadmap', note: 'now and next' },
    { command: 'roadmap 0.7.0', note: 'one of the later lives' },
  ],
  macan: 'My plan: breakfast. After that we will see.',
  seeAlso: ['changelog', 'about'],
  run({ args, system, print, style, columns, stderr, tty }) {
    const width = Math.min(columns, 76);
    const current = release(system.version);
    const wanted = args[0];
    const chosen = milestones.find(({ version }) =>
      wanted === undefined ? release(version) === current : version.startsWith(wanted),
    );
    if (!chosen) {
      stderr.write(`roadmap: there is no plan for ${wanted ?? system.version}\n`);
      return 1;
    }
    print(`${style.bright(`${chosen.version} ${chosen.name}`)}  ${style.muted(chosen.when)}`);
    for (const line of wrap(chosen.theme, width)) print(line);
    for (const goal of chosen.goals) {
      for (const [i, line] of wrap(goal, width - 4).entries())
        print(`${i === 0 ? '  - ' : '    '}${line}`);
    }
    const later = milestones.filter(
      ({ version }) => release(version) > current && version !== chosen.version,
    );
    if (wanted === undefined && later.length > 0) {
      print();
      const rows = later.map(({ version, name, theme }) => [
        style.command(`roadmap ${version}`, style.green(version)),
        `${name}. ${style.muted(theme)}`,
      ]);
      for (const line of table(rows, { width: tty?.columns })) print(line);
    }
    return 0;
  },
});
