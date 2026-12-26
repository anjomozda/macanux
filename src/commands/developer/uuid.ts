import { formatDate } from '../../core/dates.ts';
import { UsageError } from '../../terminal/errors.ts';
import { defineCommand } from '../types.ts';

const MAX = 1000;
const FORM = /^[\da-f]{8}-[\da-f]{4}-([\da-f])[\da-f]{3}-([\da-f])[\da-f]{3}-[\da-f]{12}$/i;

function format(bytes: Uint8Array): string {
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
}

/** 16 random bytes that say which version of the standard they follow. */
function randomBytes(version: number): Uint8Array {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6]! & 0x0f) | (version << 4);
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  return bytes;
}

export const uuid4 = (): string => format(randomBytes(4));

/** Starts with the time in milliseconds, so these can be sorted. */
export function uuid7(time: number, counter: number): string {
  const bytes = randomBytes(7);
  for (let i = 0; i < 6; i++) bytes[i] = Math.floor(time / 2 ** (8 * (5 - i))) % 256;
  // Twelve bits that count up keep the order of those from the same millisecond.
  bytes[6] = 0x70 | (counter >> 8);
  bytes[7] = counter & 0xff;
  return format(bytes);
}

/** Says what a UUID is. Undefined when it is none. */
export function describeUuid(text: string): string | undefined {
  const [, version, variant] = FORM.exec(text) ?? [];
  if (version === undefined || variant === undefined) return undefined;
  if (/^[0-]+$/.test(text)) return 'the empty one, which stands for nothing';
  if (/^[f-]+$/i.test(text)) return 'the last one of all';
  if (!/[89ab]/i.test(variant)) return 'the right form, but from another standard';
  const number = Number.parseInt(version, 16);
  const kinds: Record<number, string> = {
    1: 'made from a clock and a network card',
    3: 'made from a name, with MD5',
    4: 'random',
    5: 'made from a name, with SHA-1',
    6: 'made from a clock, and sortable',
    7: 'made from a clock, sortable, and the rest is random',
    8: 'made in a way only its maker knows',
  };
  const kind = kinds[number];
  if (!kind) return `version ${number}, which does not exist yet`;
  if (number !== 7) return `version ${number}, ${kind}`;
  const time = Number.parseInt(text.replace('-', '').slice(0, 12), 16);
  return `version 7, from ${formatDate(time, '%F %T', true)} UTC`;
}

export default defineCommand({
  name: 'uuid',
  summary: 'make an identifier nobody else has',
  since: '0.2.0',
  description:
    'Prints random UUIDs of version 4. Those of version 7 start with the current time, which makes them easy to sort. The random numbers are the good ones that your browser uses for cryptography.',
  args: [{ name: 'count', optional: true, summary: `how many, up to ${MAX}` }],
  flags: {
    v7: { short: '7', summary: 'the kind that can be sorted by time' },
    check: { short: 'c', type: 'string', value: 'uuid', summary: 'tell what this one is' },
  },
  examples: [
    { command: 'uuid', note: 'one of a kind' },
    { command: 'uuid 3 --v7', note: 'three, in order' },
    { command: 'uuid --check 00000000-0000-0000-0000-000000000000', note: 'what is this?' },
  ],
  macan: 'There are 5 undecillion of these. There is one of me.',
  run({ args, flags, system, print, complain }) {
    if (flags.check !== undefined) {
      const description = describeUuid(flags.check.trim());
      if (description) print(description);
      else complain(`"${flags.check}" is not a UUID`);
      return;
    }
    const count = Number(args[0] ?? 1);
    if (!Number.isInteger(count) || count < 1 || count > MAX) {
      throw new UsageError(`the number of UUIDs is between 1 and ${MAX}`);
    }
    const start = crypto.getRandomValues(new Uint16Array(1))[0]! % 2048;
    for (let i = 0; i < count; i++) print(flags.v7 ? uuid7(system.now(), start + i) : uuid4());
  },
});
