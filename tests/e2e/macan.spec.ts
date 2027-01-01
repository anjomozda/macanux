import { expect, test } from './machine.ts';

test.beforeEach(({ machine }) => machine.start());

test('poking him does not take the keyboard away', async ({ machine, page }) => {
  const cat = page.getByRole('button', { name: /Poke him/ });
  const { width, height } = (await cat.boundingBox())!;
  await cat.click({ position: { x: width * 0.4, y: height * 0.6 } });
  await page.keyboard.type('echo still here');
  await expect(machine.line).toHaveValue('echo still here');
});

test('catnip works for a minute, also after a reload', async ({ machine, page }) => {
  await machine.run('catnip');
  const wild = page.getByRole('button', { name: 'Macan, wild. Poke him' });
  await expect(wild).toBeVisible();
  const { x } = (await wild.boundingBox())!;
  await expect.poll(async () => Math.abs((await wild.boundingBox())!.x - x)).toBeGreaterThan(100);

  await page.reload();
  await machine.skip();
  await expect(wild).toBeVisible();
  expect(await machine.run('mood --short')).toBe('wild');
});
