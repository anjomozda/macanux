/**
 * Colours in the notations of CSS, without any transparency. A colour is three parts of sRGB
 * between 0 and 1.
 */

export type Rgb = readonly [red: number, green: number, blue: number];

export interface Parsed {
  color: Rgb;
  /** It was outside of what a screen can show, and has been cut to fit. */
  clipped: boolean;
}

/** The named colours of CSS, as six hex digits behind their names. */
const NAMES = new Map(
  `aliceblue f0f8ff antiquewhite faebd7 aqua 00ffff aquamarine 7fffd4 azure f0ffff beige f5f5dc
  bisque ffe4c4 black 000000 blanchedalmond ffebcd blue 0000ff blueviolet 8a2be2 brown a52a2a
  burlywood deb887 cadetblue 5f9ea0 chartreuse 7fff00 chocolate d2691e coral ff7f50
  cornflowerblue 6495ed cornsilk fff8dc crimson dc143c cyan 00ffff darkblue 00008b
  darkcyan 008b8b darkgoldenrod b8860b darkgray a9a9a9 darkgreen 006400 darkgrey a9a9a9
  darkkhaki bdb76b darkmagenta 8b008b darkolivegreen 556b2f darkorange ff8c00 darkorchid 9932cc
  darkred 8b0000 darksalmon e9967a darkseagreen 8fbc8f darkslateblue 483d8b darkslategray 2f4f4f
  darkslategrey 2f4f4f darkturquoise 00ced1 darkviolet 9400d3 deeppink ff1493 deepskyblue 00bfff
  dimgray 696969 dimgrey 696969 dodgerblue 1e90ff firebrick b22222 floralwhite fffaf0
  forestgreen 228b22 fuchsia ff00ff gainsboro dcdcdc ghostwhite f8f8ff gold ffd700
  goldenrod daa520 gray 808080 green 008000 greenyellow adff2f grey 808080 honeydew f0fff0
  hotpink ff69b4 indianred cd5c5c indigo 4b0082 ivory fffff0 khaki f0e68c lavender e6e6fa
  lavenderblush fff0f5 lawngreen 7cfc00 lemonchiffon fffacd lightblue add8e6 lightcoral f08080
  lightcyan e0ffff lightgoldenrodyellow fafad2 lightgray d3d3d3 lightgreen 90ee90
  lightgrey d3d3d3 lightpink ffb6c1 lightsalmon ffa07a lightseagreen 20b2aa lightskyblue 87cefa
  lightslategray 778899 lightslategrey 778899 lightsteelblue b0c4de lightyellow ffffe0
  lime 00ff00 limegreen 32cd32 linen faf0e6 magenta ff00ff maroon 800000 mediumaquamarine 66cdaa
  mediumblue 0000cd mediumorchid ba55d3 mediumpurple 9370db mediumseagreen 3cb371
  mediumslateblue 7b68ee mediumspringgreen 00fa9a mediumturquoise 48d1cc mediumvioletred c71585
  midnightblue 191970 mintcream f5fffa mistyrose ffe4e1 moccasin ffe4b5 navajowhite ffdead
  navy 000080 oldlace fdf5e6 olive 808000 olivedrab 6b8e23 orange ffa500 orangered ff4500
  orchid da70d6 palegoldenrod eee8aa palegreen 98fb98 paleturquoise afeeee palevioletred db7093
  papayawhip ffefd5 peachpuff ffdab9 peru cd853f pink ffc0cb plum dda0dd powderblue b0e0e6
  purple 800080 rebeccapurple 663399 red ff0000 rosybrown bc8f8f royalblue 4169e1
  saddlebrown 8b4513 salmon fa8072 sandybrown f4a460 seagreen 2e8b57 seashell fff5ee
  sienna a0522d silver c0c0c0 skyblue 87ceeb slateblue 6a5acd slategray 708090 slategrey 708090
  snow fffafa springgreen 00ff7f steelblue 4682b4 tan d2b48c teal 008080 thistle d8bfd8
  tomato ff6347 turquoise 40e0d0 violet ee82ee wheat f5deb3 white ffffff whitesmoke f5f5f5
  yellow ffff00 yellowgreen 9acd32`
    .split(/\s+/)
    .flatMap((word, index, words) => (index % 2 === 0 ? [[word, words[index + 1]!] as const] : [])),
);

/** Every name that CSS has for exactly this colour. */
export function namesOf(color: Rgb): string[] {
  const digits = toHex(color).slice(1);
  return [...NAMES].filter(([, value]) => value === digits).map(([name]) => name);
}

const clamp = (value: number): number => Math.min(1, Math.max(0, value));

function fromHex(digits: string): Rgb | undefined {
  if (!/^([\da-f]{3}|[\da-f]{6})$/i.test(digits)) return undefined;
  const full = digits.length === 3 ? [...digits].map((digit) => digit + digit).join('') : digits;
  const at = (start: number) => Number.parseInt(full.slice(start, start + 2), 16) / 255;
  return [at(0), at(2), at(4)];
}

export const toHex = (color: Rgb): string =>
  `#${color
    .map((part) =>
      Math.round(part * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;

/** A number, or a percentage of `whole`. */
function amount(text: string, whole: number): number | undefined {
  const match = /^([+-]?(?:\d+(?:\.\d+)?|\.\d+))(%?)$/.exec(text);
  if (!match) return undefined;
  return match[2] ? (Number(match[1]) / 100) * whole : Number(match[1]);
}

const degrees = (text: string): number | undefined => {
  const value = text.endsWith('%') ? undefined : amount(text.replace(/deg$/, ''), 0);
  return value === undefined ? undefined : ((value % 360) + 360) % 360;
};

function fromHsl(hue: number, saturation: number, lightness: number): Rgb {
  const spread = saturation * Math.min(lightness, 1 - lightness);
  const part = (offset: number) => {
    const at = (offset + hue / 30) % 12;
    return lightness - spread * Math.max(-1, Math.min(at - 3, 9 - at, 1));
  };
  return [part(0), part(8), part(4)];
}

export function toHsl([r, g, b]: Rgb): [hue: number, saturation: number, lightness: number] {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const lightness = (max + min) / 2;
  const range = max - min;
  if (range === 0) return [0, 0, lightness];
  const saturation = range / (1 - Math.abs(2 * lightness - 1));
  const sixth =
    max === r ? ((g - b) / range + 6) % 6 : max === g ? (b - r) / range + 2 : (r - g) / range + 4;
  return [sixth * 60, saturation, lightness];
}

const linear = (part: number): number =>
  part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;

const gamma = (part: number): number =>
  part <= 0.0031308 ? part * 12.92 : 1.055 * part ** (1 / 2.4) - 0.055;

/** Oklab after Björn Ottosson, in its round form with chroma and hue. */
export function toOklch(color: Rgb): [lightness: number, chroma: number, hue: number] {
  const [r, g, b] = color.map(linear) as [number, number, number];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const lightness = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const x = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const y = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const chroma = Math.hypot(x, y);
  // Grey has no hue, only rounding errors.
  if (chroma < 0.0001) return [lightness, 0, 0];
  return [lightness, chroma, ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360];
}

function fromOklch(lightness: number, chroma: number, hue: number): Parsed {
  const x = chroma * Math.cos((hue * Math.PI) / 180);
  const y = chroma * Math.sin((hue * Math.PI) / 180);
  const l = (lightness + 0.3963377774 * x + 0.2158037573 * y) ** 3;
  const m = (lightness - 0.1055613458 * x - 0.0638541728 * y) ** 3;
  const s = (lightness - 0.0894841775 * x - 1.291485548 * y) ** 3;
  const parts = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  // What `toOklch` has rounded must not count as outside.
  const clipped = parts.some((part) => part < -0.001 || part > 1.001);
  const color = parts.map((part) => clamp(gamma(clamp(part)))) as unknown as Rgb;
  return { color, clipped };
}

/**
 * The colour that lies `part` of the way from one to the other, where 0 is the first and 1 the
 * second. Mixed in Oklab, so that equal parts look like equal steps.
 */
export function mix(from: Rgb, to: Rgb, part: number): Rgb {
  const flat = (color: Rgb) => {
    const [lightness, chroma, hue] = toOklch(color);
    const angle = (hue * Math.PI) / 180;
    return [lightness, chroma * Math.cos(angle), chroma * Math.sin(angle)] as const;
  };
  const start = flat(from);
  const end = flat(to);
  const [lightness, a, b] = start.map((value, i) => value + (end[i]! - value) * part) as [
    number,
    number,
    number,
  ];
  return fromOklch(lightness, Math.hypot(a, b), (Math.atan2(b, a) * 180) / Math.PI).color;
}

type Reader = (first: string, second: string, third: string) => Parsed | undefined;

const inside = (color: Rgb): Parsed => ({
  color: color.map(clamp) as unknown as Rgb,
  clipped: false,
});

const READERS: Record<string, Reader> = {
  rgb(...texts) {
    const parts = texts.map((text) => amount(text, 255));
    if (parts.some((part) => part === undefined || part < 0 || part > 255)) return undefined;
    return inside(parts.map((part) => part! / 255) as unknown as Rgb);
  },
  hsl(first, second, third) {
    const hue = degrees(first);
    const saturation = amount(second.replace(/%$/, ''), 0);
    const lightness = amount(third.replace(/%$/, ''), 0);
    if (hue === undefined || saturation === undefined || lightness === undefined) return undefined;
    if ([saturation, lightness].some((value) => value < 0 || value > 100)) return undefined;
    return inside(fromHsl(hue, saturation / 100, lightness / 100));
  },
  oklch(first, second, third) {
    const lightness = amount(first, 1);
    const chroma = amount(second, 0.4);
    const hue = degrees(third);
    if (lightness === undefined || chroma === undefined || hue === undefined) return undefined;
    if (lightness < 0 || lightness > 1 || chroma < 0) return undefined;
    return fromOklch(lightness, chroma, hue);
  },
};

/** Reads hex, rgb(), hsl(), oklch() and names. Undefined for everything else. */
export function parseColor(text: string): Parsed | undefined {
  const value = text.trim().toLowerCase();
  const named = NAMES.get(value);
  if (named !== undefined || value.startsWith('#')) {
    const color = fromHex(named ?? value.slice(1));
    return color && { color, clipped: false };
  }
  const match = /^(rgb|hsl|oklch)\(([^()]*)\)$/.exec(value);
  if (!match) return undefined;
  const parts = match[2]!.split(/[\s,]+/).filter(Boolean);
  if (parts.length !== 3) return undefined;
  return READERS[match[1]!]!(parts[0]!, parts[1]!, parts[2]!);
}

/** Relative luminance as WCAG 2 defines it: 0 is black, 1 is white. */
export function luminance(color: Rgb): number {
  const [r, g, b] = color.map(linear) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** From 1, the same colour, to 21, black and white. */
export function contrast(one: Rgb, other: Rgb): number {
  const [dark, light] = [luminance(one), luminance(other)].sort((a, b) => a - b) as [
    number,
    number,
  ];
  return (light + 0.05) / (dark + 0.05);
}
