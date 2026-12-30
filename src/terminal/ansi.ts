/**
 * Colours and links travel through pipes the way they do in a real terminal: as escape
 * sequences inside the text. Nothing a command prints is ever treated as HTML.
 */

export type Color = 'text' | 'bright' | 'green' | 'muted' | 'dark' | 'error' | 'warning';

export interface TextStyle {
  color?: Color;
  background?: Color;
  /** A 24-bit colour as `#rrggbb`. It takes the place of `color`. */
  rgb?: string;
  backgroundRgb?: string;
  bold?: true;
  dim?: true;
  italic?: true;
  underline?: true;
  inverse?: true;
  blink?: true;
}

export interface Segment {
  text: string;
  style: TextStyle;
  /** `https://…` opens a page, `cmd:…` puts a command on the prompt without running it. */
  link?: string;
}

type Paint = (text: string) => string;

export interface Style extends Record<Color, Paint> {
  bold: Paint;
  dim: Paint;
  italic: Paint;
  underline: Paint;
  inverse: Paint;
  blink: Paint;
  /** Paints the background. Only pictures use it. */
  on(color: Color, text: string): string;
  link(target: string, text?: string): string;
  /** Any colour, given as `#rrggbb`. Only for showing colours, the theme has its own names. */
  rgb(hex: string, text: string): string;
  onRgb(hex: string, text: string): string;
  /** A command the reader can click or tap to put it on the prompt. */
  command(line: string, text?: string): string;
}

const ESC = '\u001b';

const paint =
  (open: number, close: number): Paint =>
  (text) =>
    text === '' ? '' : `${ESC}[${open}m${text}${ESC}[${close}m`;

const osc = (target: string, text: string): string =>
  `${ESC}]8;;${target}${ESC}\\${text}${ESC}]8;;${ESC}\\`;

const trueColor = (layer: 38 | 48, hex: string, text: string): string => {
  const [r, g, b] = [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16));
  return `${ESC}[${layer};2;${r};${g};${b}m${text}${ESC}[${layer + 1}m`;
};

const BACKGROUNDS: Record<Color, number> = {
  dark: 40,
  error: 41,
  green: 42,
  warning: 43,
  text: 47,
  muted: 100,
  bright: 102,
};

export const ansi: Style = {
  text: paint(37, 39),
  bright: paint(92, 39),
  green: paint(32, 39),
  muted: paint(90, 39),
  dark: paint(34, 39),
  error: paint(31, 39),
  warning: paint(33, 39),
  bold: paint(1, 22),
  dim: paint(2, 22),
  italic: paint(3, 23),
  underline: paint(4, 24),
  blink: paint(5, 25),
  inverse: paint(7, 27),
  on: (color, text) => paint(BACKGROUNDS[color], 49)(text),
  link: (target, text = target) => osc(target, text),
  rgb: (hex, text) => trueColor(38, hex, text),
  onRgb: (hex, text) => trueColor(48, hex, text),
  command: (line, text = line) => osc(`cmd:${line}`, text),
};

const same: Paint = (text) => text;

/** The same interface without any escape sequences, for files and pipes. */
export const plain: Style = {
  text: same,
  bright: same,
  green: same,
  muted: same,
  dark: same,
  error: same,
  warning: same,
  bold: same,
  dim: same,
  italic: same,
  underline: same,
  blink: same,
  inverse: same,
  on: (_color, text) => text,
  link: (target, text = target) => text,
  rgb: (_hex, text) => text,
  onRgb: (_hex, text) => text,
  command: (line, text = line) => text,
};

const COLORS: Record<number, Color | undefined> = {
  30: 'dark',
  31: 'error',
  32: 'green',
  33: 'warning',
  34: 'dark',
  35: 'bright',
  36: 'muted',
  37: 'text',
  90: 'muted',
  91: 'error',
  92: 'bright',
  93: 'warning',
  94: 'green',
  95: 'bright',
  96: 'green',
  97: 'text',
};

const SEQUENCE = /\u001b(?:\[([0-9;]*)([A-Za-z])|\]8;[^;]*;([^\u001b\u0007]*)(?:\u001b\\|\u0007))/g;

export const stripAnsi = (text: string): string => text.replace(SEQUENCE, '');

const SAFE_LINK = /^(https:\/\/|cmd:)/;

/** Turns text with escape sequences into styled segments. Remembers its state between calls. */
export class AnsiParser {
  #style: TextStyle = {};
  #link: string | undefined;

  parse(text: string): Segment[] {
    const segments: Segment[] = [];
    const push = (chunk: string) => {
      if (chunk === '') return;
      const segment: Segment = { text: chunk, style: this.#style };
      if (this.#link !== undefined) segment.link = this.#link;
      segments.push(segment);
    };
    let last = 0;
    for (const match of text.matchAll(SEQUENCE)) {
      push(text.slice(last, match.index));
      last = match.index + match[0].length;
      const [, codes, final, link] = match;
      if (link !== undefined) this.#link = SAFE_LINK.test(link) ? link : undefined;
      else if (final === 'm') {
        const all = (codes || '0').split(';').map(Number);
        for (let i = 0; i < all.length; i++) {
          const code = all[i]!;
          if (code !== 38 && code !== 48) this.#apply(code);
          else {
            // `38;2;r;g;b` is one colour. Its numbers must not be read as codes of their own.
            if (all[i + 1] === 2) this.#applyRgb(code, all.slice(i + 2, i + 5));
            i += all[i + 1] === 2 ? 4 : all[i + 1] === 5 ? 2 : all.length;
          }
        }
      }
    }
    push(text.slice(last));
    return segments;
  }

  #applyRgb(code: 38 | 48, parts: number[]): void {
    if (parts.length !== 3 || parts.some((part) => !(part >= 0 && part <= 255))) return;
    const hex = `#${parts.map((part) => part.toString(16).padStart(2, '0')).join('')}`;
    const style: TextStyle = { ...this.#style };
    if (code === 38) {
      delete style.color;
      style.rgb = hex;
    } else {
      delete style.background;
      style.backgroundRgb = hex;
    }
    this.#style = style;
  }

  #apply(code: number): void {
    const style: TextStyle = { ...this.#style };
    switch (code) {
      case 0:
        this.#style = {};
        return;
      case 1:
        style.bold = true;
        break;
      case 2:
        style.dim = true;
        break;
      case 3:
        style.italic = true;
        break;
      case 4:
        style.underline = true;
        break;
      case 5:
        style.blink = true;
        break;
      case 7:
        style.inverse = true;
        break;
      case 22:
        delete style.bold;
        delete style.dim;
        break;
      case 23:
        delete style.italic;
        break;
      case 24:
        delete style.underline;
        break;
      case 25:
        delete style.blink;
        break;
      case 27:
        delete style.inverse;
        break;
      case 39:
        delete style.color;
        delete style.rgb;
        break;
      case 49:
        delete style.background;
        delete style.backgroundRgb;
        break;
      default: {
        const background = (code >= 40 && code <= 47) || (code >= 100 && code <= 107);
        const next = COLORS[background ? code - 10 : code];
        if (next) {
          style[background ? 'background' : 'color'] = next;
          delete style[background ? 'backgroundRgb' : 'rgb'];
        }
      }
    }
    this.#style = style;
  }
}
