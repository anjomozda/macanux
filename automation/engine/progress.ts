import type { Train } from './types.ts';

const bar = (share: number, width = 20): string => {
  const filled = Math.round(share * width);
  return '█'.repeat(filled) + '░'.repeat(width - filled);
};

/** The table in ROADMAP.md: how much of every milestone is done. */
export function renderProgress({ milestones, tasks, progress }: Train): string {
  const rows = milestones.flatMap(({ version, name, when }) => {
    const own = tasks.filter((task) => task.version === version && !progress.skipped[task.id]);
    if (own.length === 0) return [];
    const done = own.filter(({ id }) => progress.completed[id]).length;
    return [
      `| ${version} ${name} | ${when} | \`${bar(done / own.length)}\` | ${done} of ${own.length} |`,
    ];
  });
  return [
    '| Milestone | Planned for | Progress | Tasks |',
    '| --- | --- | --- | --- |',
    ...rows,
  ].join('\n');
}
