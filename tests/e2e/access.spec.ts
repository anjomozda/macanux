import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, test } from './machine.ts';

async function problems(page: Page): Promise<string[]> {
  const { violations } = await new AxeBuilder({ page }).analyze();
  return violations.flatMap(({ id, nodes }) => nodes.map(({ html }) => `${id}: ${html}`));
}

test.beforeEach(({ machine }) => machine.start());

test('the terminal can be used without seeing it', async ({ machine, page }) => {
  await machine.run('ls -la');
  await machine.run('nosuchthing');
  await page.keyboard.press('Alt+t');
  await expect.poll(() => problems(page)).toEqual([]);
});

for (const [command, heading] of [
  ['settings', 'Settings'],
  ['nano welcome.txt', 'welcome.txt'],
  ['less welcome.txt', 'welcome.txt'],
  ['snake', 'Snake'],
  ['calendar', 'Calendar'],
  ['minesweeper', 'Minesweeper'],
] as const) {
  test(`${command} too`, async ({ machine, page }) => {
    await machine.open(command);
    await expect(page.getByRole('heading', { name: heading })).toBeVisible();
    expect(await problems(page)).toEqual([]);
  });
}

test('whoever wants less motion gets less motion', async ({ machine, page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced');
  const moving = await page.evaluate(() =>
    document
      .getAnimations()
      .filter((animation) => animation.playState === 'running')
      .map((animation) => (animation as CSSAnimation).animationName),
  );
  expect(moving).toEqual([]);
  expect(await machine.run('echo calm')).toBe('calm');
});
