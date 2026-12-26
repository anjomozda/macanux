import { humanSize } from '../../core/text.ts';
import { table } from '../../terminal/layout.ts';
import { bar } from '../macan/_card.ts';
import { defineCommand } from '../types.ts';

/** What `/etc/fstab` would say, if anybody read it. */
const PLACES = [
  { device: 'indexeddb', at: '/' },
  { device: 'ram', at: '/tmp' },
  { device: 'registry', at: '/bin' },
  { device: 'devices', at: '/dev' },
  { device: 'processes', at: '/proc' },
] as const;

export default defineCommand({
  name: 'df',
  summary: 'show how full the disk is',
  since: '0.2.0',
  description:
    'One line for every part of the disk. Files at home are kept by your browser, and /tmp is forgotten when the machine restarts. The others are made up on the spot and take no space. In a pipe the sizes are in bytes.',
  flags: { bytes: { short: 'b', summary: 'exact sizes, on the screen as well' } },
  examples: [
    { command: 'df', note: 'is there room for more?' },
    { command: 'df --bytes', note: 'to the last byte' },
  ],
  macan: 'There is room for one more fish.',
  seeAlso: ['ls', 'sysinfo'],
  run({ flags, fs, stdout, print, style, columns }) {
    const exact = flags.bytes || !stdout.isTTY;
    const size = (bytes: number) => (exact ? String(bytes) : humanSize(bytes));
    let forgotten = 0;
    for (const { kind, size: bytes } of fs.walk('/tmp')) if (kind === 'file') forgotten += bytes;
    const used: Partial<Record<string, number>> = { '/': fs.used - forgotten, '/tmp': forgotten };
    const free = fs.capacity - fs.used;

    const wide = columns >= 64 && stdout.isTTY;
    const narrow = columns < 48;
    const header = ['device', 'size', 'used', 'free', 'use', 'place'];
    const rows = PLACES.map(({ device, at }) => {
      const bytes = used[at];
      if (bytes === undefined) return [device, '-', '-', '-', '-', at];
      const share = `${Math.ceil((bytes / fs.capacity) * 100)}%`;
      return [
        device,
        size(fs.capacity),
        size(bytes),
        size(free),
        wide ? `${bar((bytes / fs.capacity) * 100, style)} ${share.padStart(4)}` : share,
        at,
      ];
    });
    // On a phone, the name of the device is the one thing nobody needs.
    const lines = [header.map(style.muted), ...rows].map((row) => (narrow ? row.slice(1) : row));
    const right = ['right', 'right', 'right', 'right', 'left'] as const;
    for (const line of table(lines, { align: narrow ? right : ['left', ...right] })) print(line);
  },
});
