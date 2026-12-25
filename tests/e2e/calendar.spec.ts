import type { Page } from '@playwright/test';
import { expect, test } from './machine.ts';

test.beforeEach(async ({ machine, page }) => {
  await page.clock.setFixedTime(new Date(2026, 0, 9, 12));
  await machine.start();
});

const title = (page: Page) => page.getByRole('heading', { level: 2 });

test('a month can be walked through with the keyboard', async ({ machine, page }) => {
  await machine.run('todo call the vet due:2026-01-10');
  await machine.open('calendar');
  await expect(title(page)).toHaveText('January 2026');
  await expect(page.getByRole('button', { name: /^Friday, 9 January 2026, today/ })).toBeFocused();

  await page.keyboard.press('ArrowRight');
  const vet = page.getByRole('button', { name: 'Saturday, 10 January 2026, 1 task due' });
  await expect(vet).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(title(page)).toHaveText('10 January 2026');
  await expect(page.getByRole('region', { name: /10 January/ })).toContainText('call the vet');
  await page.keyboard.press('Escape');
  await expect(vet).toBeFocused();

  for (const [key, text] of [
    ['PageDown', 'February 2026'],
    ['Shift+PageDown', 'February 2027'],
    ['ArrowUp', 'February 2027'],
    ['ArrowUp', 'January 2027'],
    ['t', 'January 2026'],
  ] as const) {
    await page.keyboard.press(key);
    await expect(title(page)).toHaveText(text);
  }
  await page.keyboard.press('w');
  await expect(page.getByRole('listitem')).toHaveCount(7);
  await page.keyboard.press('Escape');
  await machine.prompt();
});

test('the week starts where somebody wants it', async ({ machine, page }) => {
  for (const [start, name] of [
    ['monday', 'Monday'],
    ['sunday', 'Sunday'],
  ]) {
    await machine.run(`settings weekStart ${start}`);
    await machine.open('calendar');
    await expect(page.getByRole('columnheader').first()).toHaveAccessibleName(name!);
    await page.keyboard.press('q');
    await machine.prompt();
  }
});

for (const [width, height] of [
  [1280, 720],
  [360, 640],
  [740, 360],
] as const) {
  test(`nothing jumps at ${width}x${height}, and everything fits`, async ({ machine, page }) => {
    await page.setViewportSize({ width, height });
    await machine.run('todo a task with quite a long name for one day due:2026-02-20');
    await machine.open('calendar 2026-01-31');
    const places = (selector: string) =>
      page.locator('[data-app=calendar]').evaluate(
        (element, parts) =>
          [...element.querySelectorAll(parts)].map((part) => {
            const { x, y, width, height } = part.getBoundingClientRect();
            return [x, y, width, height].map(Math.round).join(' ');
          }),
        selector,
      );
    const all = () => places('button, h2, [role=grid], [data-view]');
    /** Everything that is the same in all three views. */
    const around = () => places('h2, [data-view], h2 ~ button, [role=toolbar] button');
    await expect(title(page)).toHaveText('January 2026');
    const before = await all();
    const frame = await around();
    expect(before.length).toBeGreaterThan(50);
    for (const key of ['PageDown', 'PageDown', 'PageDown', 'Shift+PageDown', 'PageUp']) {
      const old = await title(page).textContent();
      await page.keyboard.press(key);
      await expect(title(page)).not.toHaveText(old!);
      expect(await all()).toEqual(before);
    }
    await page.keyboard.press('Shift+PageUp');
    await page.keyboard.press('PageUp');
    const busy = page.getByRole('button', { name: '20 February 2026, 1 task due' });
    const marks = await busy.evaluate((cell) => {
      const { top, bottom } = cell.getBoundingClientRect();
      return [...cell.querySelectorAll('i, span')].filter((mark) => {
        const box = mark.getBoundingClientRect();
        const shown = mark.scrollWidth > 0 && getComputedStyle(mark).display !== 'none';
        return shown && box.top >= top && box.top + mark.scrollHeight <= bottom;
      }).length;
    });
    expect(marks, 'a day with a task looks different').toBe(1);
    for (const view of ['week', 'day']) {
      await page.keyboard.press(view.charAt(0));
      await expect(page.locator(`[data-view=${view}]`)).toBeVisible();
      expect(await around()).toEqual(frame);
      const cut = await page.locator('[data-app=calendar]').evaluate((element) => {
        const box = element.getBoundingClientRect();
        return [...element.querySelectorAll('button')].filter((button) => {
          const { left, right, top, bottom } = button.getBoundingClientRect();
          return left < box.left || right > box.right || top < box.top || bottom > box.bottom;
        }).length;
      });
      expect(cut).toBe(0);
    }
  });
}

test('a tap opens a day', async ({ machine, page }) => {
  await machine.open('calendar');
  await page.getByRole('button', { name: 'Next month' }).click();
  await page.getByRole('button', { name: /^Friday, 20 February 2026/ }).click();
  await expect(title(page)).toHaveText('20 February 2026');
  await page.getByRole('button', { name: 'Next day' }).click();
  await expect(title(page)).toHaveText('21 February 2026');
  await page.getByRole('button', { name: /close/ }).click();
  await expect(title(page)).toHaveText('February 2026');
});
