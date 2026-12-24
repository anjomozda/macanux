import { expect, test } from './machine.ts';

test('the first visit gets the whole show, and a prompt at the end of it', async ({
  machine,
  page,
}) => {
  await page.goto('./');
  await expect(page.getByText('MACANUX BIOS v')).toBeVisible();
  await expect(page.getByText('Locating black cat')).toBeVisible({ timeout: 10_000 });
  await expect(page.getByText('Nine lives. Infinite commands.').first()).toBeVisible();
  await machine.prompt();
  await expect(machine.output).toContainText('Welcome to Macanux.');
  await expect(machine.output).toContainText("Type 'help' to get started.");
  await expect(machine.line).toBeFocused();
});

test('any key skips it', async ({ machine, page }) => {
  await page.goto('./');
  await expect(page.getByText('Initializing system...')).toBeVisible();
  await page.keyboard.press('Space');
  await machine.prompt();
  // It was pressed for the show, not for the prompt.
  expect(await machine.typed()).toBe('');
});

test('whoever comes back gets the short version', async ({ machine, page }) => {
  await machine.start();
  await page.reload();
  await expect(page.getByText('MACANUX BIOS v').or(machine.line)).toBeVisible();
  await expect(page.getByText('Initializing system...')).toHaveCount(0);
  await machine.prompt();
});

test('it can be switched off and on again', async ({ machine, page }) => {
  await machine.start();
  await machine.open('shutdown');
  await expect(page.getByText('Any key switches the machine on.')).toBeVisible();
  await page.waitForTimeout(1000);
  await page.keyboard.press('Space');
  await expect(page.getByRole('status', { name: 'Starting' })).toBeVisible();
  await machine.prompt();
});

test('it sleeps, and nothing is lost while it does', async ({ machine, page }) => {
  await machine.start();
  await machine.run('echo still here');
  await machine.open('sleep');
  await expect(page.getByText('Any key wakes us both.')).toBeVisible();
  await page.waitForTimeout(400);
  await page.keyboard.press('Space');
  await machine.prompt();
  await expect(machine.output).toContainText('still here');
  // The key that woke him up was not meant for the prompt.
  expect(await machine.typed()).toBe('');
});
