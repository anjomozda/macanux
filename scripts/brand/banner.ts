import { randomInt, seededRng, type Rng } from '../../src/core/random.ts';
import { GLYPH_HEIGHT, GLYPH_WIDTH, inventGlyph, SIGNS } from '../../src/apps/matrix/glyphs.ts';
import { WORDMARK } from '../../src/mascot/logo.ts';
import { ANIMATIONS, PORTRAIT, type Pixels } from '../../src/mascot/sprites.ts';
import phosphor from '../../src/themes/phosphor.ts';
import { draw, pathOf, place, svg } from './svg.ts';

const { colors } = phosphor;
const CELL_WIDTH = (GLYPH_WIDTH + 3) * 2;
const CELL_HEIGHT = (GLYPH_HEIGHT + 3) * 2;
const LIGHT = [0.95, 0.62, 0.4, 0.24, 0.12];

const without = (pixels: Pixels, letters: RegExp): Pixels =>
  pixels.map((row) => row.replace(letters, '.'));

/** The same rain as in the terminal, as a picture that moves by itself. */
function rain(width: number, height: number, rng: Rng, moving: boolean) {
  const glyphs = [...SIGNS, ...Array.from({ length: 27 }, () => inventGlyph(rng))];
  const defs = glyphs
    .map((glyph, index) => {
      const pixels = glyph.map((row) => row.replaceAll('#', 'x'));
      return `<path id="g${index}" transform="scale(2)" d="${pathOf(pixels, 'x')}"/>`;
    })
    .join('');
  let content = '';
  let style = '';
  for (let column = 0; column * CELL_WIDTH < width; column++) {
    const length = randomInt(rng, 5, 13);
    const full = length * CELL_HEIGHT;
    const use = (index: number) =>
      `<use href="#g${randomInt(rng, 0, glyphs.length - 1)}" y="${index * CELL_HEIGHT}"/>`;
    // The last one is the head of the drop. The further up, the darker they get.
    const groups = LIGHT.map((light, level) => {
      const from = Math.round(((LIGHT.length - 1 - level) / LIGHT.length) * (length - 1));
      const to = Math.round(((LIGHT.length - level) / LIGHT.length) * (length - 1));
      const cells = Array.from({ length: to - from }, (_, i) => use(from + i)).join('');
      return cells && `<g opacity="${light}">${cells}</g>`;
    }).join('');
    const head = `<g fill="${colors.text}">${use(length - 1)}</g>`;
    const seconds = randomInt(rng, 45, 110) / 10;
    const start = randomInt(rng, -full, height);
    if (moving) {
      const delay = -((start + full) / (height + full)) * seconds;
      style += `.c${column}{animation:r${length} ${seconds}s linear ${delay.toFixed(2)}s infinite}`;
      if (!style.includes(`@keyframes r${length}{`)) {
        style += `@keyframes r${length}{from{transform:translateY(${-full}px)}to{transform:translateY(${height}px)}}`;
      }
    }
    const at = `translate(0 ${start})`;
    content += `<g transform="translate(${column * CELL_WIDTH + 2} 0)"><g class="c${column}" transform="${at}">${groups}${head}</g></g>`;
  }
  return { defs, content: `<g fill="${colors.green}">${content}</g>`, style };
}

export interface BannerOptions {
  width: number;
  height: number;
  /** A data URL with the font for the text. */
  font: string;
  moving: boolean;
  /** Size of one pixel of the cat and of the letters. */
  cat: number;
  letters: number;
  address?: string;
}

/** The name on the left, and on the right a black cat in the rain. */
export function banner(options: BannerOptions): string {
  const { width, height, font, moving, cat, letters, address } = options;
  const rng = seededRng(1987);
  const drops = rain(width, height, rng, moving);

  const catLeft = width - 34 * cat - Math.round(width * 0.05);
  const catTop = height - 22 * cat;
  const body = draw(without(PORTRAIT, /[Gn]/g), { X: '#000', o: '#000' });
  // Eyes and nose sit in holes, which have to be as black as the rest of him.
  const face = draw(
    PORTRAIT.map((row) => row.replace(/[Gn]/g, 'X').replace(/o/g, '.')),
    { X: '#000' },
  );
  const outline = `<g opacity=".5">${draw(without(PORTRAIT, /[XGn]/g), { o: colors.muted })}</g>`;
  const nose = draw(without(PORTRAIT, /[XGo]/g), { n: colors.muted });
  const open = draw(without(PORTRAIT, /[Xno]/g), { G: colors.bright });
  const half = draw(without(ANIMATIONS.blinking.frames[0]!, /[Xno]/g), { G: colors.bright });
  const eyes = `<g class="open">${open}</g><g class="half" opacity="0">${half}</g>`;

  const left = Math.round(width * 0.055);
  const wordTop = Math.round(height * 0.24);
  const wordHeight = WORDMARK.length * letters;
  const text = Math.round(letters * 2.5);
  const slogan = wordTop + wordHeight + Math.round(text * 1.75);
  const prompt = slogan + Math.round(text * 1.6);
  const typed = 'cat macan';
  // VT323 characters are 0.4 em wide.
  const advance = text * 0.4;
  const label = 'anjo@macanux:~$ ';
  const typedLeft = left + label.length * advance;

  const style = [
    `@font-face{font-family:V;src:url(${font}) format("woff2")}`,
    `text{font:${text}px V,monospace;font-variant-ligatures:none;white-space:pre}`,
    drops.style,
    moving
      ? [
          '@keyframes open{0%,93%{opacity:1}94%,97%{opacity:0}98%{opacity:1}}',
          '@keyframes half{0%,93%{opacity:0}94%,97%{opacity:1}98%{opacity:0}}',
          '.open{animation:open 5.2s step-end infinite}.half{animation:half 5.2s step-end infinite}',
          `@keyframes type{0%,12%{transform:translateX(0)}42%,92%{transform:translateX(${typed.length * advance}px)}100%{transform:translateX(0)}}`,
          `.typed{animation:type 9s steps(${typed.length}) infinite}`,
          '@keyframes blink{50%{opacity:0}}.cursor{animation:blink 1.1s step-end infinite}',
          '@media (prefers-reduced-motion:reduce){*{animation:none!important}}',
        ].join('')
      : '',
  ].join('');

  const cover = moving
    ? // A black curtain hides what has not been typed yet, and the cursor hangs on its edge.
      `<g class="typed"><rect x="${typedLeft}" y="${prompt - text}" width="${(typed.length + 2) * advance}" height="${text * 1.35}" fill="#000"/><rect class="cursor" x="${typedLeft}" y="${prompt - text * 0.72}" width="${advance}" height="${text * 0.86}" fill="${colors.green}"/></g>`
    : `<rect x="${typedLeft + typed.length * advance}" y="${prompt - text * 0.72}" width="${advance}" height="${text * 0.86}" fill="${colors.green}"/>`;

  const panel = `<rect width="${Math.round(width * 0.62)}" height="${height}" fill="url(#dark)"/>`;
  return svg(
    [
      '<defs>',
      drops.defs,
      '<linearGradient id="dark"><stop offset=".72"/><stop offset="1" stop-opacity="0"/></linearGradient>',
      '<pattern id="scan" width="3" height="3" patternUnits="userSpaceOnUse"><path d="M0 2h3v1H0z" opacity=".28"/></pattern>',
      `<clipPath id="tube"><rect width="${width}" height="${height}" rx="22"/></clipPath>`,
      '</defs>',
      '<g clip-path="url(#tube)">',
      `<rect width="${width}" height="${height}"/>`,
      `<g shape-rendering="crispEdges">${drops.content}</g>`,
      panel,
      place(
        `<g shape-rendering="crispEdges">${body}${face}${outline}${nose}${eyes}</g>`,
        catLeft,
        catTop,
        cat,
      ),
      place(
        `<g shape-rendering="crispEdges">${draw(WORDMARK, { o: colors.green, G: colors.bright })}</g>`,
        left,
        wordTop,
        letters,
      ),
      `<text x="${left}" y="${slogan}" fill="${colors.text}">Nine lives. Infinite commands.</text>`,
      `<text x="${left}" y="${prompt}" fill="${colors.green}">${label}<tspan fill="${colors.text}">${typed}</tspan></text>`,
      cover,
      address
        ? `<text x="${left}" y="${height - Math.round(height * 0.09)}" fill="${colors.muted}">${address}</text>`
        : '',
      `<rect width="${width}" height="${height}" fill="url(#scan)"/>`,
      '</g>',
      `<rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="21" fill="none" stroke="${colors.dark}" stroke-width="2"/>`,
    ].join(''),
    {
      width,
      height,
      title: 'Macanux. Nine lives. Infinite commands.',
      style,
      crisp: false,
    },
  );
}
