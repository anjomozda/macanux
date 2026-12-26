import type { Locator, Page } from '@playwright/test';
import { SIZES } from '../../src/games/minesweeper/board.ts';
import { deduce, type Conclusions } from '../../src/games/minesweeper/solver.ts';
import { expect, test } from './machine.ts';

test.beforeEach(({ machine }) => machine.start());

const fields = (page: Page) => page.getByRole('gridcell').getByRole('button');
const field = (page: Page, cell: number) => fields(page).nth(cell);
const message = (page: Page) => page.locator('[data-app=minesweeper]').getByRole('status');
const label = (locator: Locator) => locator.getAttribute('aria-label');

/** What somebody who listens to the fields would conclude. Only for screens in landscape. */
async function think(page: Page, level = 0): Promise<Conclusions> {
  const labels = await fields(page).evaluateAll((all) =>
    all.map((one) => one.getAttribute('aria-label') ?? ''),
  );
  const numbers = new Map<number, number>();
  for (const [cell, text] of labels.entries()) {
    const [open, count = '0'] = /: (?:(\d) cats?|nobody) around$/.exec(text) ?? [];
    if (open !== undefined) numbers.set(cell, Number(count));
  }
  return deduce(SIZES[level]!, numbers);
}

test('a round can be won with the keyboard, without waking anybody', async ({ machine, page }) => {
  await machine.open('minesweeper');
  await expect(message(page)).toHaveText('9 cats are asleep in here. Do not wake them.');
  const start = page.locator(':focus');
  await expect(start).toHaveAttribute('aria-label', 'Row 5, column 5: closed');
  await page.keyboard.press('Enter');
  await expect(start).toHaveAttribute('aria-label', 'Row 5, column 5: nobody around');
  await expect(message(page)).toHaveText(/^Nobody around\. \d+ fields opened\.$/);

  let [x, y] = [4, 4];
  for (let turns = 0; turns < 81; turns++) {
    if (/Nobody woke up/.test((await message(page).textContent()) ?? '')) break;
    const [target] = (await think(page)).safe;
    expect(target, 'something is certain').toBeDefined();
    const [toX, toY] = [target! % 9, Math.floor(target! / 9)];
    for (; x < toX; x++) await page.keyboard.press('ArrowRight');
    for (; x > toX; x--) await page.keyboard.press('ArrowLeft');
    for (; y < toY; y++) await page.keyboard.press('ArrowDown');
    for (; y > toY; y--) await page.keyboard.press('ArrowUp');
    await expect(field(page, target!)).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(field(page, target!)).not.toHaveAttribute('aria-label', /closed/);
  }
  await expect(message(page)).toHaveText(/^Nobody woke up\. \d:\d\d, your best time\./);
  await expect(page.getByRole('button', { name: /marked$/ })).toHaveCount(9);
  await page.keyboard.press('Escape');
  await machine.prompt();
  expect(await machine.run('sysinfo > /dev/null; echo done')).toBe('done');
  await machine.open('minesweeper');
  await expect(page.getByText(/best \d:\d\d/)).toBeVisible();
});

test('marks protect, and a number opens the rest', async ({ machine, page }) => {
  await machine.open('minesweeper');
  await field(page, 40).click();
  let cat: number | undefined;
  while (cat === undefined) {
    const { safe, cats } = await think(page);
    [cat] = cats;
    if (cat === undefined) await field(page, [...safe][0]!).click();
  }
  const place = field(page, cat);
  await expect(page.getByText('9 cats', { exact: true })).toBeVisible();
  await place.click({ button: 'right' });
  expect(await label(place)).toMatch(/: marked$/);
  await expect(page.getByText('8 cats', { exact: true })).toBeVisible();
  await place.click();
  expect(await label(place), 'a marked field cannot be opened').toMatch(/: marked$/);
  await page.keyboard.press('f');
  expect(await label(place)).toMatch(/: closed$/);
  await expect(page.getByText('9 cats', { exact: true })).toBeVisible();

  await place.click();
  await expect(message(page)).toHaveText(/Somebody woke up/);
  expect(await label(place)).toMatch(/: a cat, awake$/);
  await expect(page.getByRole('button', { name: /: a cat, asleep$/ })).toHaveCount(8);
  await page.getByRole('button', { name: 'Again' }).click();
  await expect(page.getByRole('button', { name: /: closed$/ })).toHaveCount(81);
});

test('the clock begins with the first field, and stops at the end', async ({ machine, page }) => {
  await page.clock.install();
  await machine.open('minesweeper');
  const clock = page.getByText(/^\d+:\d\d$/).first();
  await page.clock.runFor(3000);
  await expect(clock).toHaveText('0:00');
  await field(page, 40).click();
  await page.clock.runFor(65_000);
  await expect(clock).toHaveText('1:05');
  await page.keyboard.press('n');
  await expect(clock).toHaveText('0:00');
});

for (const [width, height, least] of [
  [1366, 768, 40],
  [360, 640, 27],
  [360, 800, 32],
  [740, 360, 24],
] as const) {
  test(`every level fits at ${width}x${height}, and nothing jumps`, async ({ machine, page }) => {
    await page.setViewportSize({ width, height });
    await machine.open('minesweeper');
    for (const [level, name] of ['kitten', 'cat', 'tiger'].entries()) {
      await page.getByRole('radio', { name }).click();
      const { columns, rows } = SIZES[level]!;
      await expect(fields(page)).toHaveCount(columns * rows);
      const places = () =>
        page.locator('[data-app=minesweeper]').evaluate((element) => {
          const box = element.getBoundingClientRect();
          const parts = [...element.querySelectorAll('h1, button:not([data-again]), [role=grid]')];
          return {
            boxes: parts.map((part) => {
              const { x, y, width, height } = part.getBoundingClientRect();
              return [x, y, width, height].map(Math.round).join(' ');
            }),
            outside: parts.filter((part) => {
              const { left, right, top, bottom } = part.getBoundingClientRect();
              return left < box.left || right > box.right || top < box.top || bottom > box.bottom;
            }).length,
            smallest: Math.min(
              ...[...element.querySelectorAll('[role=gridcell] button')].map((cell) => {
                const { width, height } = cell.getBoundingClientRect();
                return Math.min(width, height);
              }),
            ),
          };
        });
      const before = await places();
      expect(before.outside).toBe(0);
      expect(before.smallest).toBeGreaterThanOrEqual(least);
      // Without thinking, somebody wakes up sooner or later.
      for (let cell = 0; cell < columns * rows; cell++) {
        if (await page.getByRole('button', { name: 'Again' }).isVisible()) break;
        await field(page, cell).click();
      }
      await expect(page.getByRole('button', { name: 'Again' })).toBeVisible();
      expect((await places()).boxes).toEqual(before.boxes);
    }
  });
}
