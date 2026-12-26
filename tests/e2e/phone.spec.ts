import { expect, test } from './machine.ts';

test.beforeEach(async ({ machine, page }) => {
  await page.goto('./');
  await expect(page.getByRole('status', { name: 'Starting' })).toBeVisible();
  await page.touchscreen.tap(100, 300);
  await machine.prompt();
});

test('the page never scrolls sideways', async ({ machine, page }) => {
  for (const command of ['neofetch', 'help', 'ls -la /etc', 'macan']) await machine.run(command);
  const { width, content } = await page.evaluate(() => ({
    width: innerWidth,
    content: document.documentElement.scrollWidth,
  }));
  expect(content).toBeLessThanOrEqual(width);
});

test('has the keys that phones do not have', async ({ machine, page }) => {
  await page.touchscreen.tap(100, 300);
  await machine.type('cat wel');
  await page.getByRole('button', { name: 'Tab, complete' }).tap();
  expect(await machine.typed()).toBe('cat welcome.txt ');
  await page.getByRole('button', { name: 'Enter' }).tap();
  await expect(machine.output).toContainText('He was here first');
  await page.getByRole('button', { name: 'Previous command' }).tap();
  expect(await machine.typed()).toBe('cat welcome.txt ');
});

test('a tap on a command is enough to use it', async ({ machine, page }) => {
  await page.locator('[data-fill=help]').first().tap();
  expect(await machine.typed()).toBe('help');
  await page.getByRole('button', { name: 'Enter' }).tap();
  await expect(machine.output).toContainText('neofetch');
});

test('Snake stays large when the phone lies on its side', async ({ machine, page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await machine.open('snake kitten');
  await page.getByRole('button', { name: 'Play' }).tap();
  await expect(page.getByRole('button', { name: /up/i })).toBeVisible();
  await expect
    .poll(async () => (await page.getByRole('img', { name: /^Snake/ }).boundingBox())?.height)
    .toBeGreaterThan(200);
});

test('Snake can be steered with a thumb', async ({ machine, page }) => {
  await machine.open('snake cat');
  await page.getByRole('button', { name: 'Play' }).tap();
  await expect(page.getByRole('button', { name: /up/i })).toBeVisible();
  await page.getByRole('button', { name: /up/i }).tap();
  await expect(page.getByText('Game over')).toBeVisible({ timeout: 15_000 });
});

test('a long press marks a cat, and a tap opens a field', async ({ machine, page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await machine.open('minesweeper tiger');
  const place = page.getByRole('button', { name: 'Row 2, column 2: closed' });
  const box = (await place.boundingBox())!;
  expect(box.width, 'large enough for a thumb').toBeGreaterThanOrEqual(24);
  const touch = { pointerType: 'touch', clientX: box.x + 9, clientY: box.y + 9 };
  await place.dispatchEvent('pointerdown', touch);
  const marked = page.getByRole('button', { name: 'Row 2, column 2: marked' });
  await expect(marked).toBeVisible();
  // The finger leaves, and the browser calls that a click.
  await marked.dispatchEvent('pointerup', touch);
  await marked.dispatchEvent('click', { detail: 1 });
  await marked.tap();
  await expect(marked).toBeVisible();

  await page.getByRole('button', { name: 'mark', exact: true }).tap();
  await marked.tap();
  await expect(place).toBeVisible();
  await page.getByRole('button', { name: 'open', exact: true }).tap();
  await place.tap();
  await expect(page.getByRole('button', { name: 'Row 2, column 2: nobody around' })).toBeVisible();
});
