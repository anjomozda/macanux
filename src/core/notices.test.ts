import { describe, expect, it } from 'vitest';
import { MemoryStorage } from '../storage/index.ts';
import { createMachine } from '../testing/machine.ts';
import type { Permission } from './host.ts';

async function setUp(permission: Permission, answer: Permission = permission) {
  const browser = { permission, away: false, asked: 0, shown: [] as string[] };
  const storage = new MemoryStorage();
  const machine = await createMachine({
    storage,
    host: {
      away: () => browser.away,
      notifications: {
        permission: () => browser.permission,
        ask: async () => {
          browser.asked++;
          return (browser.permission = answer);
        },
        show: (title, text) => browser.shown.push(`${title}: ${text}`),
      },
    },
  });
  const events: string[] = [];
  machine.system.events.on('notice', ({ title, text }) => events.push(`${title}: ${text}`));
  machine.system.events.on('missed', () => events.push('missed'));
  return { machine, notices: machine.system.notices, browser, events, storage };
}

describe('messages', () => {
  it('stay in the corner while somebody is looking', async () => {
    const { notices, browser, events } = await setUp('granted');
    notices.send('tea is ready');
    expect(events).toEqual(['Message: tea is ready']);
    expect(browser.shown).toEqual([]);
  });

  it('also come from the browser when the page is in the background', async () => {
    const { notices, browser, events } = await setUp('granted');
    browser.away = true;
    notices.send('tea is ready', 'Timer');
    expect(events).toEqual(['Timer: tea is ready']);
    expect(browser.shown).toEqual(['Timer: tea is ready']);
  });

  it.each(['denied', 'missing'] as const)('work when the permission is %s', async (permission) => {
    const { notices, browser, events } = await setUp(permission);
    browser.away = true;
    notices.send('tea is ready');
    expect(events).toEqual(['Message: tea is ready']);
    expect(browser.shown).toEqual([]);
    expect(await notices.allow()).toBe(permission);
    expect(browser.asked).toBe(0);
  });

  it('offer the permission once, the first time that it would have helped', async () => {
    const { notices, browser, events } = await setUp('default', 'granted');
    notices.send('one');
    expect(events).toEqual(['Message: one']);
    browser.away = true;
    notices.send('two');
    notices.send('three');
    expect(events.slice(1)).toEqual(['Message: two', 'missed', 'Message: three']);
    expect(browser.asked, 'nobody is asked without having said yes').toBe(0);
    expect(await notices.allow()).toBe('granted');
    expect(await notices.allow()).toBe('granted');
    expect(browser.asked).toBe(1);
    notices.send('four');
    expect(browser.shown).toEqual(['Macanux: four']);
  });

  it('are remembered, but not more than twenty', async () => {
    const { machine, notices, storage } = await setUp('missing');
    for (let i = 1; i <= 23; i++) notices.send(`number ${i}`);
    expect(notices.recent).toHaveLength(20);
    expect(notices.recent.at(-1)).toEqual({
      time: machine.system.now(),
      title: 'Message',
      text: 'number 23',
    });
    await machine.system.flush();
    const later = await createMachine({ storage });
    expect(later.system.notices.recent.map(({ text }) => text)).toEqual(
      notices.recent.map(({ text }) => text),
    );
  });

  it('survive nonsense in the storage', async () => {
    const storage = new MemoryStorage();
    const saved = { recent: [{ time: 'x' }, null, { time: 1, title: 'A', text: 'b' }], offered: 1 };
    await storage.write('kv', { put: [['notices', saved]] });
    const { system } = await createMachine({ storage });
    expect(system.notices.recent).toEqual([{ time: 1, title: 'A', text: 'b' }]);
  });
});
