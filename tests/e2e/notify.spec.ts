import { expect, test } from './machine.ts';

/** A browser that has not decided yet, and a person who may look away. */
declare global {
  interface Window {
    away: boolean;
    calls: string[];
  }
}

test.beforeEach(async ({ machine, page }) => {
  await page.addInitScript(() => {
    window.away = false;
    window.calls = [];
    document.hasFocus = () => !window.away;
    class Fake extends EventTarget {
      static permission: NotificationPermission = 'default';
      static requestPermission = async () => (Fake.permission = 'granted');
      constructor(title: string, options: NotificationOptions) {
        super();
        window.calls.push(`${title}: ${options.body}`);
      }
    }
    Object.defineProperty(window, 'Notification', { value: Fake });
  });
  await machine.start();
});

test('a message appears in the corner and leads to the list', async ({ machine, page }) => {
  await machine.run('notify the tea is ready');
  const note = page.getByRole('button', { name: /the tea is ready/ });
  await expect(note).toBeVisible();
  await note.click();
  await expect(note).toHaveCount(0);
  expect(await machine.typed()).toBe('notify --list');
  await page.keyboard.press('Enter');
  await expect(machine.output).toContainText(/\d\d:\d\d\s+the tea is ready/);
  expect(await page.evaluate(() => window.calls)).toEqual([]);
});

test('the browser calls once it was allowed to', async ({ machine, page }) => {
  await page.evaluate(() => (window.away = true));
  await machine.run('notify one');
  const offer = page.getByRole('button', { name: /while you were away/ });
  await expect(offer).toBeVisible();
  expect(await page.evaluate(() => window.calls)).toEqual([]);
  await offer.click();
  expect(await machine.typed()).toBe('notify --allow');
  await page.keyboard.press('Enter');
  await expect(machine.output).toContainText('Macanux may call you now');
  await machine.run('notify two');
  expect(await page.evaluate(() => window.calls)).toEqual(['Macanux: two']);
});
