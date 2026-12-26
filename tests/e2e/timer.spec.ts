import { expect, test } from './machine.ts';

test.beforeEach(({ machine }) => machine.start());

test('a timer calls, and survives when the page is closed', async ({ machine, page }) => {
  await machine.run('timer 1h eggs');
  await machine.run('timer 1 tea');
  await expect(page.getByRole('button', { name: /Timer\s*tea/ })).toBeVisible();

  await machine.run('timer 1 bread');
  await page.goto('about:blank');
  await page.waitForTimeout(1200);
  await machine.start();
  await expect(page.getByRole('button', { name: /Timer\s*bread/ })).toBeVisible();
  const list = await machine.run('timer');
  expect(list).toContain('eggs');
  expect(list).not.toMatch(/tea|bread/);
});
