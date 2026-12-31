import { expect, it } from 'vitest';
import { createMachine } from '../../testing/machine.ts';

it('opens the calendar on a certain day', async () => {
  const machine = await createMachine();
  const opened: unknown[] = [];
  const open = async (app: string, params: unknown) => void opened.push([app, params]);
  for (const line of ['calendar', 'calendar 2027-03-14', 'calendar 2027-03']) {
    expect(await machine.run(line, { tty: { open } })).toMatchObject({ status: 0 });
  }
  expect(opened).toEqual([
    ['calendar', {}],
    ['calendar', { date: '2027-03-14' }],
    ['calendar', { date: '2027-03-01' }],
  ]);
  for (const wrong of ['2027-02-29', '2027-13', 'friday', '0000-01-01']) {
    expect(await machine.run(`calendar ${wrong}`, { tty: { open } })).toMatchObject({ status: 2 });
  }
  expect(opened).toHaveLength(3);
});

it('sends pipes to somebody who can print', async () => {
  const machine = await createMachine();
  expect(await machine.run('calendar')).toEqual({
    out: '',
    err: 'calendar: this one needs a screen. To print a month, use cal\n',
    status: 1,
  });
});
