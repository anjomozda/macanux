import {
  contrast,
  luminance,
  parseColor,
  toHex,
  toHsl,
  toOklch,
  type Rgb,
} from '../../core/color.ts';
import { themes } from '../../themes/index.ts';
import { UsageError } from '../../terminal/errors.ts';
import { defineCommand } from '../types.ts';

const BLACK: Rgb = [0, 0, 0];
const WHITE: Rgb = [1, 1, 1];

/** Cut and not rounded, so that nothing seems to pass a limit that it misses. */
const ratio = (one: Rgb, other: Rgb): string =>
  `${(Math.floor(contrast(one, other) * 100) / 100).toFixed(2)}:1`;

/** The limits of WCAG 2 for text. */
function verdict(value: number): string {
  if (value >= 4.5) return 'easy to read';
  return value >= 3 ? 'for large text only' : 'hard to read';
}

export default defineCommand({
  name: 'color',
  summary: 'show a colour in every notation',
  since: '0.2.0',
  description:
    'Reads #39f, rgb(), hsl(), oklch() and the names of CSS, and prints the colour as hex, rgb, hsl and oklch. It also gives the luminance, the contrast against black and white, and says whether text in this colour can be read on the current theme. Put quotes around # and brackets.',
  args: [{ name: 'color', many: true }],
  examples: [
    { command: 'color "#39ff14"', note: 'the green of the house' },
    { command: 'color rebeccapurple', note: 'a name of CSS' },
    { command: 'color "hsl(30, 100%, 50%)"', note: 'from another notation' },
  ],
  macan: 'I only care whether it moves.',
  seeAlso: ['theme'],
  run({ args, system, print, style }) {
    const text = args.join(' ');
    const parsed = parseColor(text);
    if (!parsed) throw new UsageError(`"${text}" is not a colour I know`);
    const { color, clipped } = parsed;

    const hex = toHex(color);
    const [hue, saturation, light] = toHsl(color);
    const [lightness, chroma, angle] = toOklch(color);
    const percent = (value: number) => `${Math.round(value * 100)}%`;
    const rows: [string, string][] = [
      ['hex', hex],
      ['rgb', `rgb(${color.map((part) => Math.round(part * 255)).join(', ')})`],
      ['hsl', `hsl(${Math.round(hue) % 360}, ${percent(saturation)}, ${percent(light)})`],
      ['oklch', `oklch(${(lightness * 100).toFixed(1)}% ${chroma.toFixed(4)} ${angle.toFixed(1)})`],
      ['luminance', luminance(color).toFixed(3)],
      ['on black', ratio(color, BLACK)],
      ['on white', ratio(color, WHITE)],
    ];
    for (const [name, value] of rows) print(`${style.muted(name.padEnd(11))}${value}`);

    const theme = themes.find((item) => item.id === system.settings.get().theme)!;
    const background = parseColor(theme.colors.background)!.color;
    print();
    print(
      `On ${theme.title}: ${ratio(color, background)}, ${verdict(contrast(color, background))}`,
    );
    // A picture means nothing without the colours, so it stays out of pipes and files.
    if (style.onRgb(hex, ' ') !== ' ') {
      print(`${style.onRgb(hex, '        ')}  ${style.rgb(hex, 'The quick black cat.')}`);
    }
    if (clipped) print('No screen can show that. This is close.');
  },
});
