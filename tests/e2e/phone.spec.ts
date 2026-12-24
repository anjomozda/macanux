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
