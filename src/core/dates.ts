export const DAYS = 'Sunday Monday Tuesday Wednesday Thursday Friday Saturday'.split(' ');
export const MONTHS =
  'January February March April May June July August September October November December'.split(
    ' ',
  );

const two = (value: number): string => String(value).padStart(2, '0');

export interface Clock {
  year: number;
  /** 0 to 11. */
  month: number;
  day: number;
  weekday: number;
  hour: number;
  minute: number;
  second: number;
  /** Minutes east of UTC. */
  offset: number;
  zone: string;
}

export function clockOf(time: number, utc = false): Clock {
  const date = new Date(time);
  const offset = utc ? 0 : -date.getTimezoneOffset();
  const shifted = new Date(time + offset * 60_000);
  const zone = utc
    ? 'UTC'
    : (new Intl.DateTimeFormat('en-US', { timeZoneName: 'short' })
        .formatToParts(date)
        .find((part) => part.type === 'timeZoneName')?.value ?? 'UTC');
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth(),
    day: shifted.getUTCDate(),
    weekday: shifted.getUTCDay(),
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
    second: shifted.getUTCSeconds(),
    offset,
    zone,
  };
}

/** ISO 8601 week number: weeks start on Monday, week 1 holds the first Thursday. */
export function isoWeek(year: number, month: number, day: number): number {
  const date = new Date(Date.UTC(year, month, day));
  date.setUTCDate(date.getUTCDate() + 4 - (date.getUTCDay() || 7));
  const start = Date.UTC(date.getUTCFullYear(), 0, 1);
  return Math.ceil(((date.getTime() - start) / 86_400_000 + 1) / 7);
}

/** `strftime` for the placeholders people actually use. Unknown ones stay as they are. */
export function formatDate(time: number, format: string, utc = false): string {
  const c = clockOf(time, utc);
  const sign = c.offset < 0 ? '-' : '+';
  const offset = Math.abs(c.offset);
  const values: Record<string, () => string> = {
    Y: () => String(c.year),
    y: () => two(c.year % 100),
    m: () => two(c.month + 1),
    d: () => two(c.day),
    e: () => String(c.day).padStart(2),
    H: () => two(c.hour),
    I: () => two(c.hour % 12 || 12),
    M: () => two(c.minute),
    S: () => two(c.second),
    p: () => (c.hour < 12 ? 'AM' : 'PM'),
    A: () => DAYS[c.weekday]!,
    a: () => DAYS[c.weekday]!.slice(0, 3),
    B: () => MONTHS[c.month]!,
    b: () => MONTHS[c.month]!.slice(0, 3),
    j: () =>
      String((Date.UTC(c.year, c.month, c.day) - Date.UTC(c.year, 0, 0)) / 86_400_000).padStart(
        3,
        '0',
      ),
    u: () => String(c.weekday || 7),
    V: () => two(isoWeek(c.year, c.month, c.day)),
    s: () => String(Math.floor(time / 1000)),
    Z: () => c.zone,
    z: () => `${sign}${two(Math.floor(offset / 60))}${two(offset % 60)}`,
    F: () => `${c.year}-${two(c.month + 1)}-${two(c.day)}`,
    T: () => `${two(c.hour)}:${two(c.minute)}:${two(c.second)}`,
    R: () => `${two(c.hour)}:${two(c.minute)}`,
    n: () => '\n',
    '%': () => '%',
  };
  return format.replace(/%([A-Za-z%])/g, (match, key: string) =>
    Object.hasOwn(values, key) ? values[key]!() : match,
  );
}
