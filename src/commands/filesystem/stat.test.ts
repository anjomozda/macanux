import { beforeEach, describe, expect, it } from 'vitest';
import { createMachine, type Machine } from '../../testing/machine.ts';

let machine: Machine;
beforeEach(async () => {
  machine = await createMachine();
});
const out = async (line: string) => (await machine.run(line)).out;

describe('stat', () => {
  it('describes files, directories and devices', async () => {
    await machine.run('echo -n 12345 > five; chmod 640 five');
    const text = await out('stat five');
    expect(text).toMatch(/^Path +\/home\/anjo\/five$/m);
    expect(text).toMatch(/^Size +5 bytes$/m);
    expect(text).toMatch(/^Permissions +-rw-r----- \(640\)$/m);
    expect(text).toMatch(/^Changed +2026-01-09 12:00:00/m);
    expect(await out('stat -c %F five ~ /dev/null')).toBe('file\ndirectory\ndevice\n');
    expect(await out('touch nothing; stat -c %F nothing')).toBe('empty file\n');
  });

  it('prints single values for scripts', async () => {
    await machine.run('echo -n 12345 > five; chmod 755 five');
    expect(await out('stat --format "%n|%s|%a|%A|%U|%G|100%%" five')).toBe(
      'five|5|755|-rwxr-xr-x|anjo|anjo|100%\n',
    );
    const seconds = Math.floor(machine.system.now() / 1000);
    expect(await out('stat -c "%Y %W" five')).toBe(`${seconds} ${seconds}\n`);
    expect(await out('stat -c %U /etc/shadow')).toBe('macan\n');
  });

  it('explains letters it does not know', async () => {
    const { err, status } = await machine.run('stat -c %q welcome.txt');
    expect(err).toMatch(/%q means nothing here\. There are %n %s/);
    expect(status).toBe(2);
  });

  it('goes on after a file that is missing', async () => {
    const { out: text, err, status } = await machine.run('stat -c %n nowhere welcome.txt');
    expect(text).toBe('welcome.txt\n');
    expect(err).toMatch(/^stat: nowhere: No such file/);
    expect(status).toBe(1);
  });
});
