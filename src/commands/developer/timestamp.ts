import { formatDate } from '../../core/dates.ts';
import { table } from '../../terminal/layout.ts';
import { defineCommand } from '../types.ts';

/** As seconds, this would be in the year 5138. So it must mean milliseconds. */
const MUST_BE_MILLISECONDS = 1e11;

/** The last moment a calendar in a browser knows about, in both directions. */
const END_OF_TIME = 8.64e15;

const DATE =
  /^(\d{4})-(\d{1,2})-(\d{1,2})(?:(?:T|\s+)(\d{1,2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3})\d*)?)?\s*(Z|UTC|[+-]\d{2}(?::?\d{2})?)?)?$/i;

const DAYS: Readonly<Record<string, number>> = { yesterday: -1, today: 0, tomorrow: 1 };

/** `+02:00` as minutes. */
function parseOffset(zone: string): number {
  const [, sign, hours = '0', minutes = '0'] = /^([+-])(\d{2}):?(\d{2})?$/.exec(zone) ?? [];
  return (sign === '-' ? -1 : 1) * (Number(hours) * 60 + Number(minutes));
}

/** The moment that a text means. Undefined when it means none. */
export function readDate(text: string, now: number): number | undefined {
  if (/^now$/i.test(text)) return now;
  const written = text.replace(/^(yesterday|today|tomorrow)\b/i, (word) => {
    const noon = new Date(now);
    noon.setHours(12);
    noon.setDate(noon.getDate() + DAYS[word.toLowerCase()]!);
    return formatDate(noon.getTime(), '%F');
  });
  const match = DATE.exec(written);
  if (!match) return undefined;
  const [year, month, day, hour, minute, second] = match
    .slice(1, 7)
    .map((part) => Number(part ?? 0)) as [number, number, number, number, number, number];
  const ms = Number((match[7] ?? '').padEnd(3, '0'));
  const zone = match[8];

  const utc = new Date(0);
  utc.setUTCFullYear(year, month - 1, day);
  // 30 February would silently become 2 March.
  if (utc.getUTCMonth() !== month - 1 || utc.getUTCDate() !== day) return undefined;
  if (hour > 23 || minute > 59 || second > 59) return undefined;
  if (zone === undefined) {
    const local = new Date(0);
    local.setFullYear(year, month - 1, day);
    return local.setHours(hour, minute, second, ms);
  }
  return utc.setUTCHours(hour, minute, second, ms) - parseOffset(zone) * 60_000;
}

export default defineCommand({
  name: 'timestamp',
  summary: 'translate between dates and numbers',
  since: '0.2.0',
  description:
    'Computers count the seconds since 1 January 1970. Without anything, this prints the number of right now. A number becomes a date, and whether it counts seconds or milliseconds is easy to see. A date becomes a number, in your own time zone unless the date brings one along.',
  passthrough: true,
  args: [{ name: 'when', optional: true, many: true, summary: 'a number or a date' }],
  flags: { ms: { short: 'm', summary: 'count in milliseconds' } },
  examples: [
    { command: 'timestamp', note: 'now' },
    { command: 'timestamp 1767956400', note: 'which day was that?' },
    { command: 'timestamp 2026-01-09T18:30:00Z', note: 'a date as a number' },
    { command: 'timestamp tomorrow 9:00', note: 'words work too' },
  ],
  macan: "It is nap o'clock. It is always nap o'clock.",
  seeAlso: ['date', 'cal'],
  run({ args, flags, system, print, complain, style, columns }) {
    const text = args.join(' ').trim();
    const now = system.now();
    const inUnits = (time: number) => String(flags.ms ? time : Math.floor(time / 1000));

    if (/^[+-]?\d+$/.test(text)) {
      const number = Number(text);
      const time = flags.ms || Math.abs(number) >= MUST_BE_MILLISECONDS ? number : number * 1000;
      if (Math.abs(time) > END_OF_TIME) {
        complain('no calendar goes that far');
        return;
      }
      const rows = [
        ['Local', formatDate(time, '%F %T %z, %A')],
        ['UTC', formatDate(time, '%F %T, %A', true)],
        ['ISO', new Date(time).toISOString().replace('.000Z', 'Z')],
      ];
      for (const line of table(rows.map(([label, value]) => [style.muted(label!), value!]))) {
        print(line);
      }
      return;
    }

    const time = text === '' ? now : readDate(text, now);
    if (time !== undefined) {
      print(inUnits(time));
      return;
    }
    const known = [
      ['1767956400', 'seconds or milliseconds since 1970'],
      ['2026-01-09', 'the start of a day'],
      ['2026-01-09 18:30', 'a time where you are'],
      ['2026-01-09T18:30:00+02:00', 'a time somewhere else'],
      ['now, today, tomorrow 9:00', 'and yesterday'],
    ];
    complain(
      [`"${text}" is not a date I can read. Try one of these:`]
        .concat(columns < 70 ? known.map(([example]) => example!) : table(known))
        .join('\n  '),
    );
  },
});
