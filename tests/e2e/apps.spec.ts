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

for (const command of ['matrix', 'stars', 'snow']) {
  test(`${command} waits in its tab while somebody types in another one`, async ({
    machine,
    page,
  }) => {
    await machine.open(command);
    await expect(page.locator('[data-app] canvas')).toBeVisible();
    await page.keyboard.press('Alt+t');
    await machine.prompt();
    expect(await machine.run('echo here')).toBe('here');
    await page.keyboard.press('Alt+1');
    await expect(page.locator('[data-session=active] [data-app] canvas')).toBeVisible();
  });
}

test('the stars move, or twinkle where they are', async ({ machine, page }) => {
  const sky = page.getByRole('img', { name: /stars.*Any key/ });
  await machine.open('stars');
  await expect(sky).toBeVisible();
  const picture = () => sky.evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL());
  const before = await picture();
  await expect.poll(picture).not.toBe(before);
  await page.waitForTimeout(300);
  await page.keyboard.press('q');
  await machine.prompt();
});

test('keys feed the fire, and Escape puts it out', async ({ machine, page }) => {
  const fire = page.getByRole('img', { name: /fire.*Escape ends it/ });
  await machine.open('fire');
  await expect(fire).toBeVisible();
  await page.waitForTimeout(300);
  await page.keyboard.press('q');
  await page.keyboard.press('Enter');
  await expect(fire).toBeVisible();
  await page.keyboard.press('Escape');
  await machine.prompt();
  await expect(fire).toHaveCount(0);
});

test('it stops raining when a key is pressed', async ({ machine, page }) => {
  await machine.open('matrix');
  await expect(page.locator('canvas').first()).toBeVisible();
  await page.waitForTimeout(300);
  await page.keyboard.press('q');
  await machine.prompt();
});
