import { beforeEach, describe, expect, it } from 'vitest';
import { decodeBase64, encodeBase64 } from '../../core/base64.ts';
import { createMachine, type Machine } from '../../testing/machine.ts';

let machine: Machine;
beforeEach(async () => {
  machine = await createMachine();
});

describe('base64', () => {
  it('goes there and back', async () => {
    expect((await machine.run('echo hi | base64')).out).toBe('aGkK\n');
    expect((await machine.run('echo hi | base64 | base64 --decode')).out).toBe('hi\n');
    const text = 'Mačka 猫 \u{1f408}\u200d⬛';
    expect((await machine.run(`echo "${text}" | base64 | base64 -d`)).out).toBe(`${text}\n`);
    expect((await machine.run(`echo "${text}" | base64 -u | base64 -d`)).out).toBe(`${text}\n`);
  });

  it('keeps every byte of a picture', async () => {
    const bytes = Uint8Array.from({ length: 100_000 }, (_, i) => (i * 7) % 256);
    machine.system.fs.writeFile('/home/anjo/cat.png', bytes);
    await machine.run('base64 cat.png > cat.txt; base64 -d -o copy.png cat.txt');
    expect(machine.system.fs.readBytes('/home/anjo/copy.png')).toEqual(bytes);
    const { err, status } = await machine.run('base64 -d cat.txt');
    expect(err).toMatch(/not text/);
    expect(status).toBe(1);
  });

  it('breaks lines, or does not', async () => {
    const input = 'x'.repeat(100);
    const lines = (await machine.run('base64', { input })).out.trimEnd().split('\n');
    expect(lines.map((line) => line.length)).toEqual([76, 60]);
    expect((await machine.run('base64 --wrap 0', { input })).out).toBe(`${lines.join('')}\n`);
    expect((await machine.run('base64 -w -3', { input })).status).toBe(2);
    expect((await machine.run('base64', { input: '' })).out).toBe('');
  });

  it('knows the alphabet for addresses, and nonsense', async () => {
    const bytes = Uint8Array.of(251, 255, 254);
    expect(encodeBase64(bytes)).toBe('+//+');
    machine.system.fs.writeFile('/home/anjo/b', bytes);
    expect((await machine.run('base64 --url b')).out).toBe('-__-\n');
    expect(decodeBase64('-__-')).toEqual(bytes);
    for (const nonsense of ['a', 'hello!', 'ab=c']) expect(decodeBase64(nonsense)).toBeUndefined();
    const { err, status } = await machine.run('base64 -d', { input: 'what?' });
    expect(err).toBe('base64: this is not Base64\n');
    expect(status).toBe(1);
  });
});
