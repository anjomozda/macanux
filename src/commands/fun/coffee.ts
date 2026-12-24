import type { System } from '../../core/system.ts';
import type { Style } from '../../terminal/ansi.ts';
import { defineCommand } from '../types.ts';

const HOUR = 3_600_000;
const FULL = 4;

const STEAM = [
  ['    )  (    ', '   (    )   '],
  ['   (    )   ', '    )  (    '],
];

/** A cup, seen from the side. `level` is how much of it is full. */
export function drawCup(style: Style, level = FULL, steam: number | undefined = 0): string[] {
  const { green, muted, text } = style;
  const rows = Array.from({ length: FULL }, (_, row) => {
    const inside = FULL - row <= level ? green('▒'.repeat(10)) : ' '.repeat(10);
    const handle = ['─╮', ' │', '─╯', ''][row]!;
    const wall = row === 0 || row === 2 ? '├' : '│';
    return `  ${text('│')}${inside}${text(wall + handle)}`;
  });
  const steaming = steam === undefined ? ['', ''] : STEAM[steam % STEAM.length]!;
  return [
    ...steaming.map((line) => muted(`  ${line}`.trimEnd())),
    `  ${text(`┌${'─'.repeat(10)}┐`)}`,
    ...rows,
    `  ${text(`╰${'─'.repeat(10)}╯`)}`,
    ` ${muted('═'.repeat(14))}`,
  ];
}

const TEAPOT = [
  '             ●',
  '        ╭────┴────╮',
  ' ╲   ╭──╯         ╰──╮',
  '  ╲──╯               ├─╮',
  '   ╲                 │ │',
  '    ╲                ├─╯',
  '     ╰──╮         ╭──╯',
  '        ╰─────────╯',
];

const REMARKS = [
  'Black. Like the cat.',
  'Careful, it is hot. The cat has already decided that it is his.',
  'No milk. Somebody drank it. Nobody is saying who.',
  'Strong enough to hold the spoon. There is no spoon.',
];

/** When this machine has made coffee. */
const cups = new WeakMap<System, number[]>();

export default defineCommand({
  name: 'coffee',
  summary: 'brew a cup, unless the machine is a teapot',
  since: '0.2.0',
  description:
    'Makes one cup of coffee. The machine is a computer first, and once in a while it insists that it is a teapot. That is an official answer, number 418.',
  examples: [{ command: 'coffee', note: 'the day can begin' }],
  macan: 'You drink that on purpose. And you call me strange.',
  async run({ system, tty, print, style, sleep }) {
    const now = system.now();
    if (system.rng() < 1 / 20) {
      for (const line of TEAPOT) print(style.green(line));
      print();
      print("418: I'm a teapot. Ask again, I may change my mind.");
      return;
    }
    if (tty && !system.reducedMotion) {
      const picture = tty.live();
      try {
        for (let frame = 0; frame < 14; frame++) {
          const level = Math.min(FULL, Math.floor(frame / 2));
          const steam = level === FULL ? Math.floor(frame / 2) : undefined;
          picture.update(drawCup(style, level, steam).join('\n'));
          await sleep(180);
        }
      } finally {
        picture.done();
      }
    } else {
      for (const line of drawCup(style)) print(line);
    }
    if (tty) print(system.macan.choose(REMARKS));

    const recent = [...(cups.get(system) ?? []).filter((time) => now - time < HOUR), now];
    cups.set(system, recent);
    if (recent.length === 3) {
      system.macan.say('Three cups in one hour. I can hear your heart from here.', 'looking');
    } else if (recent.length > 3) {
      system.macan.say('Have a glass of water. I will hold the cup.', 'angry');
    }
  },
});
