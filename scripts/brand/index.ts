/**
 * Draws every logo, icon and banner from the sprites the system itself uses.
 *
 *   node scripts/brand/index.ts
 *
 * Run it after changing a sprite or the colours of the default theme.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';
import sharp from 'sharp';
import { toBlocks, trim } from '../../src/mascot/blocks.ts';
import { WORDMARK, WORDMARK_WIDTH } from '../../src/mascot/logo.ts';
import { ANIMATIONS, FACE, PORTRAIT, type Pixels } from '../../src/mascot/sprites.ts';
import { plain } from '../../src/terminal/ansi.ts';
import phosphor from '../../src/themes/phosphor.ts';
import { banner } from './banner.ts';
import { animate, draw, place, svg } from './svg.ts';

const ROOT = path.resolve(import.meta.dirname, '../..');
const { colors } = phosphor;

const CAT = {
  X: colors.background,
  o: colors.muted,
  G: colors.bright,
  P: colors.background,
  n: colors.green,
  w: colors.text,
};
const LETTERS = { o: colors.green, G: colors.bright };
const black = (width: number, height: number) => `<path d="M0 0h${width}v${height}H0z"/>`;

const written: string[] = [];
function save(file: string, content: string | Uint8Array): void {
  const target = path.join(ROOT, file);
  mkdirSync(path.dirname(target), { recursive: true });
  writeFileSync(target, content);
  written.push(`${file} ${(content.length / 1024).toFixed(1)}K`);
}

const FACE_WIDTH = 15;
const FACE_HEIGHT = 11;

/** The face on a square, with as many pixels of air around it as asked for. */
function icon(air: number, options: { background: boolean; title?: string }): string {
  const size = FACE_WIDTH + 2 * air;
  const top = Math.floor((size - FACE_HEIGHT) / 2);
  return svg((options.background ? black(size, size) : '') + place(draw(FACE, CAT), air, top), {
    width: size,
    height: size,
    title: options.title ?? 'Macan',
    scale: 8,
  });
}

const png = async (source: string, size: number): Promise<Buffer> =>
  sharp(Buffer.from(source), { density: 72 })
    .resize(size, size, { kernel: 'nearest' })
    .png({ palette: true })
    .toBuffer();

// --- icons -------------------------------------------------------------------------------

save(
  'public/favicon.svg',
  svg(place(draw(FACE, CAT), 0.5, 2.5), { width: 16, height: 16, title: 'Macanux', scale: 2 }),
);
save('public/favicon-32.png', await png(icon(0, { background: false }), 32));
save('public/icon-180.png', await png(icon(4, { background: true }), 180));
save('public/icon-192.png', await png(icon(3, { background: true }), 192));
save('public/icon-512.png', await png(icon(3, { background: true }), 512));
save('public/icon-maskable-512.png', await png(icon(7, { background: true }), 512));

// --- logos -------------------------------------------------------------------------------

const GAP = 4;
const logoWidth = FACE_WIDTH + GAP + WORDMARK_WIDTH;
const logo = (cat: Record<string, string>, letters: Record<string, string>): string =>
  place(draw(FACE, cat), 0, 0) + place(draw(WORDMARK, letters), FACE_WIDTH + GAP, 3);

const framed = (content: string) => ({
  content: black(logoWidth + 8, FACE_HEIGHT + 8) + place(content, 4, 4),
  width: logoWidth + 8,
  height: FACE_HEIGHT + 8,
  title: 'Macanux',
  scale: 12,
});
const main = framed(logo(CAT, LETTERS));
save('brand/logo.svg', svg(main.content, main));
save(
  'brand/logo-transparent.svg',
  svg(logo(CAT, LETTERS), { width: logoWidth, height: FACE_HEIGHT, title: 'Macanux', scale: 12 }),
);

const ink = '#000000';
save(
  'brand/logo-mono.svg',
  svg(logo({ o: ink, G: ink, n: ink }, { o: ink, G: ink }), {
    width: logoWidth,
    height: FACE_HEIGHT,
    title: 'Macanux',
    scale: 12,
  }),
);

// Two eyes in the dark. On a black screen, that is all there is of a black cat.
const eyes = FACE.map((row) => row.replace(/[^G]/g, '.'));
save(
  'brand/logo-minimal.svg',
  svg(black(15, 15) + place(draw(eyes, { G: colors.bright }), 0, 1), {
    width: 15,
    height: 15,
    title: 'Macanux',
    scale: 16,
  }),
);
save(
  'brand/wordmark.svg',
  svg(draw(WORDMARK, LETTERS), {
    width: WORDMARK_WIDTH,
    height: WORDMARK.length,
    title: 'Macanux',
    scale: 16,
  }),
);

// The way he looks while the machine starts: dim, and with the eyes already open.
const boot = framed(
  `<g opacity=".45">${logo({ X: colors.background, o: colors.muted, n: colors.muted }, { o: colors.muted })}</g>` +
    place(draw(eyes, { G: colors.bright }), 0, 0) +
    place(
      draw(
        WORDMARK.map((row) => row.replace(/o/g, '.')),
        LETTERS,
      ),
      FACE_WIDTH + GAP,
      3,
    ),
);
save('brand/logo-boot.svg', svg(boot.content, boot));

const art = (pixels: Pixels): string => `${toBlocks(trim(pixels), plain).join('\n')}\n`;
save('brand/logo.txt', `${toBlocks(WORDMARK, plain, { o: 'green', G: 'green' }).join('\n')}\n`);
save('brand/macan.txt', art(PORTRAIT));

// --- moving pictures ---------------------------------------------------------------------

const { idle, blinking, looking, happy } = ANIMATIONS;
const life = animate([idle, blinking, idle, looking, blinking, idle, happy, happy], CAT);
save(
  'brand/macan.svg',
  svg(life.content, { width: 34, height: 22, title: 'Macan', scale: 8, style: life.style }),
);
const nap = animate([ANIMATIONS.sleeping], CAT);
save(
  'brand/macan-sleeping.svg',
  svg(nap.content, { width: 34, height: 22, title: 'Macan, asleep', scale: 6, style: nap.style }),
);

const vt323 = readFileSync(path.join(ROOT, 'src/assets/fonts/vt323-400.woff2'));
const font = `data:font/woff2;base64,${vt323.toString('base64')}`;
save(
  'brand/banner.svg',
  banner({ width: 1280, height: 420, font, moving: true, cat: 15, letters: 15 }),
);

// --- pictures with text, drawn by a real browser -------------------------------------------

const browser = await chromium.launch();
const photograph = async (source: string, width: number, height: number): Promise<Buffer> => {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.setContent(`<style>body{margin:0;background:#000}svg{display:block}</style>${source}`);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  const picture = await page.screenshot();
  await page.close();
  return sharp(picture).png({ palette: true, colours: 128 }).toBuffer();
};
const social = banner({
  width: 1280,
  height: 640,
  font,
  moving: false,
  cat: 18,
  letters: 17,
  address: 'macanux.web.app',
});
save('public/social.png', await photograph(social, 1280, 640));

// Everything important stays inside of the circle that profile pictures are cut to.
const AVATAR = 28;
const sitting = trim(PORTRAIT);
const portrait = svg(
  black(AVATAR, AVATAR) +
    place(
      draw(sitting, CAT),
      Math.round((AVATAR - sitting[0]!.length) / 2) + 1,
      (AVATAR - sitting.length) / 2,
    ),
  { width: AVATAR, height: AVATAR, title: 'Macan', scale: 18 },
);
save('brand/avatar.svg', portrait);
save('brand/avatar.png', await png(portrait, AVATAR * 18));
await browser.close();

console.log(written.join('\n'));
