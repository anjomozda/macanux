import { expect, test } from './machine.ts';

test.beforeEach(({ machine }) => machine.start());

test('nano writes a file, and asks before it loses one', async ({ machine, page }) => {
  await machine.open('nano poem.txt');
  const text = page.getByRole('textbox', { name: /poem\.txt/ });
  await expect(text).toBeFocused();
  await page.keyboard.type('black cat');
  await page.keyboard.press('Enter');
  await page.keyboard.type('black screen');
  await page.keyboard.press('Control+x');
  await page.keyboard.press('y');
  await machine.prompt();
  expect(await machine.run('cat poem.txt')).toBe('black cat\nblack screen');

  await machine.open('nano poem.txt');
  await expect(text).toBeFocused();
  await page.keyboard.type('dog');
  await page.keyboard.press('Control+x');
  await page.keyboard.press('n');
  await machine.prompt();
  expect(await machine.run('head -n 1 poem.txt')).toBe('black cat');
});

test('less scrolls and searches', async ({ machine, page }) => {
  await machine.open('man macan | less');
  const document = page.getByRole('document', { name: 'input' });
  await expect(document).toBeFocused();
  await page.keyboard.press('/');
  await page.keyboard.type('macan');
  await page.keyboard.press('Enter');
  await expect(document.locator('mark[data-current=true]').first()).toBeVisible();
  await page.keyboard.press('q');
  await machine.prompt();
  await expect(machine.line).toBeFocused();
});

test('settings change the screen at once', async ({ machine, page }) => {
  const green = () =>
    page.evaluate(() => document.documentElement.style.getPropertyValue('--green'));
  const before = await green();
  await machine.open('settings');
  await page.getByRole('radio', { name: 'moss' }).check({ force: true });
  expect(await green()).not.toBe(before);
  await page.keyboard.press('Escape');
  await machine.prompt();
});

test('Snake starts, pauses, ends and keeps the score', async ({ machine, page }) => {
  await machine.open('snake cat');
  await expect(page.getByRole('button', { name: /Play/ })).toBeEnabled();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: /Play/ })).toHaveCount(0);
  await page.keyboard.press('p');
  await expect(page.getByText('Paused')).toBeVisible();
  await page.keyboard.press('p');
  await expect(page.getByText('Paused')).toHaveCount(0);
  await page.keyboard.press('ArrowUp');
  await expect(page.getByText('Game over')).toBeVisible({ timeout: 15_000 });
  await page.keyboard.press('Escape');
  await machine.prompt();
});

test('it stops raining when a key is pressed', async ({ machine, page }) => {
  await machine.open('matrix');
  await expect(page.locator('canvas').first()).toBeVisible();
  await page.waitForTimeout(300);
  await page.keyboard.press('q');
  await machine.prompt();
});
