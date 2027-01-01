import { beforeEach, describe, expect, it } from 'vitest';
import { stripAnsi } from '../../terminal/ansi.ts';
import { createMachine, type Machine } from '../../testing/machine.ts';

let machine: Machine;
beforeEach(async () => {
  machine = await createMachine();
});
const out = async (line: string) => (await machine.run(line)).out;
const tableAt = async (columns: number) => {
  const { out: text } = await machine.run('ascii', { tty: { columns } });
  return stripAnsi(text).trimEnd().split('\n').slice(1);
};

describe('the table', () => {
  it.each([
    [80, 16],
    [60, 32],
    [36, 64],
  ])('has %i columns to fill, and needs %i lines', async (columns, rows) => {
    const lines = await tableAt(columns);
    expect(lines).toHaveLength(rows);
    for (const line of lines) expect(line.length).toBeLessThanOrEqual(columns);
  });

  it('has all 128 characters, each with both numbers', async () => {
    const cells = [...(await out('ascii')).matchAll(/(\d+) ([0-9a-f]{2}) (\S+)/g)];
    const numbers = cells.map(([, decimal]) => Number(decimal)).sort((a, b) => a - b);
    expect(numbers).toEqual(Array.from({ length: 128 }, (_, code) => code));
    for (const [, decimal, hex, name] of cells) {
      const code = Number(decimal);
      expect(parseInt(hex!, 16)).toBe(code);
      if (code > 32 && code < 127) expect(name).toBe(String.fromCharCode(code));
      else expect(name).toMatch(/^[A-Z][A-Z0-9]{1,2}$/);
    }
  });

  it('puts a letter next to its small one on a phone', async () => {
    expect((await tableAt(36)).find((line) => /\bA\b/.test(line))).toBe(' 1 01 SOH   65 41 A');
  });
});

describe('one character', () => {
  it('is explained', async () => {
    expect(await out('ascii A')).toBe('A  65  0x41  capital letter\n');
    expect(await out('ascii "~"')).toBe('~  126  0x7e  tilde\n');
  });

  it('can be found by its number', async () => {
    for (const number of ['65', '0x41', '0X41', 'U+0041', 'u+41']) {
      expect(await out(`ascii ${number}`), number).toMatch(/^A {2}65 /);
    }
  });

  it('is both when it is one digit', async () => {
    const lines = (await out('ascii 7')).trimEnd().split('\n');
    expect(lines).toEqual(['7    55  0x37  digit', 'BEL   7  0x07  bell, Ctrl+G']);
  });

  it('can be found by its name', async () => {
    expect(await out('ascii tilde')).toBe('~  126  0x7e  tilde\n');
    expect(await out('ascii "Question Mark"')).toMatch(/^\? {2}63 /);
    expect(await out('ascii tab')).toMatch(/^HT {2}9 .* tab, Ctrl\+I$/m);
  });

  it('has a name when it cannot be seen', async () => {
    for (const question of ['27', 'esc', 'ESC', '0x1b']) {
      expect(await out(`ascii ${question}`), question).toMatch(/^ESC {2}27 .* escape, Ctrl\+\[$/m);
    }
    expect(await out('ascii "\u001b"')).toMatch(/^ESC /);
    expect(await out('ascii " "')).toMatch(/^SP {2}32 .* space$/m);
    expect(await out('ascii 127')).toMatch(/^DEL {2}127 .* delete/);
    expect(await out('ascii 0')).toMatch(/^NUL +0 .* null/m);
  });

  it('can be a star, or a question mark', async () => {
    expect(await out('ascii *')).toMatch(/^\* {2}42 .* asterisk$/m);
    expect(await out('ascii ?')).toMatch(/^\? {2}63 .* question mark$/m);
  });

  it('shows its code point beyond ASCII', async () => {
    expect(await out('ascii é')).toBe('é  233  U+00E9  not in ASCII, c3 a9 in UTF-8\n');
    expect(await out('ascii U+1F408')).toMatch(/^\u{1f408} {2}128008 {2}U\+1F408 .*f0 9f 90 88/u);
    expect(await out('ascii 128')).toMatch(/^\? {2}128 {2}U\+0080/);
  });
});

it('takes a word apart', async () => {
  const lines = (await out('ascii "Hi !"')).trimEnd().split('\n');
  expect(lines.map((line) => line.split(' ')[0])).toEqual(['H', 'i', 'SP', '!']);
  expect(await out('ascii A é')).toMatch(/^A .*\né /);
});

it('refuses numbers that are no character', async () => {
  for (const [question, answer] of [
    ['1114112', /ends at U\+10FFFF/],
    ['U+D800', /half/],
    ['""', /which character/],
  ] as const) {
    const { err, status } = await machine.run(`ascii ${question}`);
    expect(err, question).toMatch(answer);
    expect(status).toBe(2);
  }
});

it('fits on a phone, also with an explanation', async () => {
  const { out: text } = await machine.run('ascii 27 é', { tty: { columns: 36 } });
  for (const line of stripAnsi(text).split('\n')) expect(line.length).toBeLessThanOrEqual(36);
});
