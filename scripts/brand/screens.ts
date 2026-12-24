/**
 * Photographs and films the real system for the README. Nothing in these pictures is drawn.
 *
 *   npm run build && npm run screens -- [name...]
 */
import { mkdirSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { chromium, type Browser, type Page } from '@playwright/test';
import sharp from 'sharp';
import { preview } from 'vite';

const ROOT = path.resolve(import.meta.dirname, '../..');
const OUT = path.join(ROOT, 'brand/screens');
/** The clock in the pictures. A time at which only the cat should be awake. */
const NIGHT = new Date(2026, 11, 24, 4, 31);

const server = await preview({ root: ROOT, preview: { port: 4373, strictPort: true } });
const url = server.resolvedUrls?.local[0];
if (!url) throw new Error('The preview has no address');
const browser: Browser = await chromium.launch();
mkdirSync(OUT, { recursive: true });

function save(name: string, content: Uint8Array): void {
  const file = path.join(OUT, name);
  writeFileSync(file, content);
  console.log(`brand/screens/${name} ${(statSync(file).size / 1024).toFixed(0)}K`);
}

interface Look {
  width: number;
  height: number;
  scale: number;
  phone?: boolean;
}

/** A new machine with a clock that only moves when it is told to. */
async function machine({ width, height, scale, phone = false }: Look): Promise<Page> {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: scale,
    isMobile: phone,
    hasTouch: phone,
  });
  const page = await context.newPage();
  await page.clock.install({ time: NIGHT });
  await page.clock.pauseAt(new Date(NIGHT.getTime() + 1000));
  await page.goto(url!);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  return page;
}

/** Lets some time pass on the machine. The disk needs a little of the real one as well. */
async function pass(page: Page, ms: number): Promise<void> {
  for (let left = ms; left > 0; left -= 100) {
    await page.clock.runFor(Math.min(left, 100));
    await page.waitForTimeout(4);
  }
}

async function run(page: Page, line: string, ms = 600): Promise<void> {
  await page.keyboard.type(line);
  await page.keyboard.press('Enter');
  await pass(page, ms);
}

async function ready(page: Page): Promise<void> {
  await pass(page, 300);
  await page.keyboard.press('Escape');
  await pass(page, 12_000);
  await run(page, 'clear', 9000);
}

const photograph = async (page: Page): Promise<Buffer> =>
  sharp(await page.screenshot())
    .png({ palette: true, colours: 200, effort: 10 })
    .toBuffer();

const DESK: Look = { width: 1280, height: 720, scale: 1.5 };

const pictures: Record<string, () => Promise<void>> = {
  async terminal() {
    const page = await machine(DESK);
    await ready(page);
    await run(page, 'neofetch');
    await run(page, 'ls -l ~ | grep -v Desktop | head -5');
    await run(page, 'cta welcome.txt', 5000);
    save('terminal.png', await photograph(page));
  },
  async snake() {
    const page = await machine(DESK);
    await ready(page);
    await run(page, 'snake', 300);
    await page.keyboard.press('Enter');
    await pass(page, 1500);
    save('snake.png', await photograph(page));
  },
  async matrix() {
    const page = await machine(DESK);
    await ready(page);
    await run(page, 'matrix', 6000);
    save('matrix.png', await photograph(page));
  },
  async editor() {
    const page = await machine(DESK);
    await ready(page);
    await run(page, 'nano ~/Projects/hello/hello.sh', 500);
    save('editor.png', await photograph(page));
  },
  async phone() {
    const page = await machine({ width: 390, height: 780, scale: 2, phone: true });
    await ready(page);
    await run(page, 'macan');
    await run(page, 'pet', 6000);
    save('phone.png', await photograph(page));
  },
  film,
};

/** The first minute with the machine, a little shorter than it really is. */
async function film(): Promise<void> {
  const FRAME = 100;
  const page = await machine({ width: 960, height: 540, scale: 1 });
  const frames: { picture: Buffer; delay: number }[] = [];
  const shoot = async (ms: number, step = FRAME) => {
    for (let time = 0; time < ms; time += step) {
      await page.clock.runFor(step);
      await page.waitForTimeout(8);
      const picture = await page.screenshot();
      const last = frames.at(-1);
      if (last?.picture.equals(picture)) last.delay += step;
      else frames.push({ picture, delay: step });
    }
  };
  const type = async (line: string) => {
    for (const char of line) {
      await page.keyboard.type(char);
      await shoot(FRAME);
    }
    await shoot(300);
    await page.keyboard.press('Enter');
  };

  await shoot(8000);
  await type('neofetch');
  await shoot(2600);
  await type('pet');
  await shoot(2400);
  await type('matrix');
  await shoot(3400);
  await page.keyboard.press('Escape');
  await shoot(800);

  const film = await sharp(
    frames.map(({ picture }) => picture),
    { join: { animated: true } },
  )
    .webp({ delay: frames.map(({ delay }) => delay), loop: 0, quality: 74, effort: 6 })
    .toBuffer();
  console.log(`${frames.length} frames`);
  save('preview.webp', film);
}

const wanted = process.argv.slice(2);
for (const [name, take] of Object.entries(pictures)) {
  if (wanted.length === 0 || wanted.includes(name)) await take();
}
await browser.close();
await server.close();
process.exit(0);
