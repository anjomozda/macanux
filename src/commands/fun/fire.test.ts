import { expect, it, vi } from 'vitest';
import { createMachine } from '../../testing/machine.ts';

it('opens the sky with the fire, and needs a screen for it', async () => {
  const machine = await createMachine();
  const open = vi.fn(async () => undefined);
  expect((await machine.run('fire --speed 99', { tty: { open } })).status).toBe(0);
  expect(open).toHaveBeenCalledWith('sky', { scene: 'fire', speed: 9 }, expect.anything());
  expect(await machine.run('fire')).toMatchObject({ status: 1, out: '' });
});
