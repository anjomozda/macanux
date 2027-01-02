import { beforeEach, describe, expect, it } from 'vitest';
import { createMachine, type Machine } from '../../testing/machine.ts';

const SHA1 = 'a9993e364706816aba3e25717850c26c9cd0d89d';
const SHA256 = 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad';
const SHA512 =
  'ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a' +
  '2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f';

let machine: Machine;
beforeEach(async () => {
  machine = await createMachine();
  machine.system.fs.writeFile('/tmp/abc', 'abc');
  machine.system.fs.writeFile('/tmp/meow', 'meow\n');
  await machine.run('cd /tmp');
});

describe('sha256sum', () => {
  it.each([
    ['sha1sum', SHA1],
    ['sha256sum', SHA256],
    ['sha512sum', SHA512],
  ])('%s knows the checksum of abc', async (command, sum) => {
    expect((await machine.run(`${command} abc`)).out).toBe(`${sum}  abc\n`);
    expect((await machine.run(command, { input: 'abc' })).out).toBe(`${sum}  -\n`);
  });

  it('confirms what has not changed, and names what has', async () => {
    await machine.run('sha256sum abc meow > sums');
    expect(await machine.run('sha256sum -c sums')).toEqual({
      out: 'abc: OK\nmeow: OK\n',
      err: '',
      status: 0,
    });
    await machine.run('echo woof > meow');
    expect(await machine.run('sha256sum --check sums')).toEqual({
      out: 'abc: OK\nmeow: FAILED\n',
      err: 'sha256sum: WARNING: 1 computed checksum did NOT match\n',
      status: 1,
    });
  });

  it('reads lists from a pipe, also those made for binary files', async () => {
    const input = `# from elsewhere\r\n${SHA1.toUpperCase()} *abc\r\n`;
    expect(await machine.run('sha1sum -c', { input })).toMatchObject({
      out: 'abc: OK\n',
      status: 0,
    });
  });

  it('complains about missing files and about lines that are something else', async () => {
    const input = `${SHA256}  abc\nnot a checksum\n${SHA256}  gone\n`;
    const { out, err, status } = await machine.run('sha256sum -c', { input });
    expect(out).toBe('abc: OK\ngone: FAILED open or read\n');
    expect(err).toMatch(/gone: No such file/);
    expect(err).toMatch(/1 line is improperly formatted/);
    expect(err).toMatch(/1 listed file could not be read/);
    expect(status).toBe(1);
  });

  it('does not take the list of another algorithm', async () => {
    const { err, status } = await machine.run('sha256sum -c', { input: `${SHA1}  abc\n` });
    expect(err).toMatch(/no properly formatted checksum lines found/);
    expect(status).toBe(1);
  });

  it('keeps awkward names on one line', async () => {
    machine.system.fs.writeFile('/tmp/a\nb\\c', 'abc');
    await machine.run(`sha256sum * > /tmp/sums`);
    expect(machine.system.fs.readText('/tmp/sums')).toContain(`\\${SHA256}  a\\nb\\\\c\n`);
    const { out, status } = await machine.run('sha256sum -c /tmp/sums');
    expect(out).toContain('\\a\\nb\\\\c: OK\n');
    expect(status).toBe(0);
  });

  it('goes on after a file that is not there', async () => {
    const { out, err, status } = await machine.run('sha256sum gone abc');
    expect(out).toBe(`${SHA256}  abc\n`);
    expect(err).toMatch(/gone: No such file/);
    expect(status).toBe(1);
  });
});
