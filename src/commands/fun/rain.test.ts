import { expect, it, vi } from 'vitest';
import { createMachine } from '../../testing/machine.ts';

it('opens the sky with the rain, and needs a screen for it', async () => {
  const machine = await createMachine();
  const open = vi.fn(async () => undefined);
  expect((await machine.run('rain --speed 99', { tty: { open } })).status).toBe(0);
  expect(open).toHaveBeenCalledWith('sky', { scene: 'rain', speed: 9 }, expect.anything());
  expect(await machine.run('rain')).toMatchObject({ status: 1, out: '' });
});
