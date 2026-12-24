import type { Report } from './land.ts';
import type { Config } from './types.ts';

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

export const daysLeft = (stock: number, { dailyTarget }: Config): number =>
  Math.floor(stock / dailyTarget);

/** True when somebody should finish more tasks soon, or look at the ones that failed. */
export const needsAttention = (report: Report, config: Config): boolean =>
  daysLeft(report.stock, config) < config.lowStockDays ||
  report.failed.some(({ parked }) => parked);

/** What a run has done, for the summary page of the workflow. */
export function summary(report: Report, config: Config): string {
  const { day, landed, failed, waiting, stock, reason } = report;
  const lines = [`# ${day}`, ''];
  if (landed.length > 0) {
    lines.push(`${plural(landed.length, 'task')} landed:`, '');
    lines.push(...landed.map(({ task, title }) => `- **${task}** ${title}`), '');
  } else lines.push(`Nothing landed. ${reason ?? ''}.`, '');
  if (failed.length > 0) {
    lines.push('## Did not pass', '');
    for (const { task, reason, parked } of failed) {
      const next = parked
        ? `It is on \`${config.branches.parked}${task}\` now.`
        : 'It gets another try.';
      lines.push(`- **${task}** ${reason}. ${next}`);
    }
    lines.push('');
  }
  if (waiting.length > 0) {
    lines.push('<details><summary>Waiting</summary>', '');
    lines.push(
      ...waiting.map(({ task, reason }) => `- **${task}** ${reason}`),
      '',
      '</details>',
      '',
    );
  }
  const days = daysLeft(stock, config);
  lines.push(`Finished work for ${plural(days, 'more day')} (${plural(stock, 'task')}).`, '');
  return lines.join('\n');
}
