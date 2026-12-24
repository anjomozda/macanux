import { expect, test } from './machine.ts';

test.beforeEach(({ browserName }) =>
  test.skip(browserName !== 'chromium', 'other engines cannot be cut off from the network here'),
);

test('works without a network, apps included', async ({ machine, page, context }) => {
  await machine.start();
  await page.evaluate(async () => {
    const { active } = await navigator.serviceWorker.ready;
    if (active?.state === 'activated') return;
    await new Promise<void>((resolve) =>
      active?.addEventListener('statechange', () => active.state === 'activated' && resolve()),
    );
  });
  await context.setOffline(true);
  await page.reload();
  await machine.skip();
  expect(await machine.run('echo "who needs a network"')).toBe('who needs a network');
  await machine.open('snake');
  await expect(page.getByRole('heading', { name: 'Snake' })).toBeVisible();
  await page.keyboard.press('Escape');
  await machine.prompt();
});

test('nothing is asked from another server', async ({ machine, page, baseURL }) => {
  const foreign: string[] = [];
  page.on('request', (request) => {
    const { protocol, origin } = new URL(request.url());
    if (protocol.startsWith('http') && origin !== new URL(baseURL!).origin) foreign.push(origin);
  });
  await machine.start();
  await machine.run('neofetch');
  expect(foreign).toEqual([]);
});
