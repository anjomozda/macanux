import { describe, expect, it } from 'vitest';
import { printf } from '../../core/printf.ts';
import { createMachine } from '../../testing/machine.ts';

describe('printf', () => {
  // The answers of GNU coreutils.
  it.each<[string, string[], string]>([
    ['%-10s|%5.2f', ['tuna', '3.5'], 'tuna      | 3.50'],
    ['%5s|%.2s|', ['ab', 'abcdef'], '   ab|ab|'],
    ['%d %i %+d % d %05d', ['42', '-7', '5', '5', '-42'], '42 -7 +5  5 -0042'],
    ['%.3d|%.0d|%8.3d', ['7', '0', '-7'], '007||    -007'],
    ['%x %X %#x %#X %#o %o', ['255', '255', '255', '255', '8', '8'], 'ff FF 0xff 0XFF 010 10'],
    ['%d %d %d', ['0x1f', '017', "'A"], '31 15 65'],
    ['%x', ['-1'], 'ffffffffffffffff'],
    ['%d', ['9223372036854775807'], '9223372036854775807'],
    ['%f %.0f %.0f %.0f %#.0f', ['1.5', '0.5', '1.5', '2.5', '3'], '1.500000 0 2 2 3.'],
    ['%.2f %.2f %.3f', ['2.675', '-0', '9.9996'], '2.67 -0.00 10.000'],
    ['%e %.2E %.0e', ['1234.5', '0.000123', '9.5'], '1.234500e+03 1.23E-04 1e+01'],
    ['%f %F %05f', ['inf', 'nan', '-inf'], 'inf NAN  -inf'],
    ['%08.2f|%-8.2f|', ['-3.5', '2'], '-0003.50|2.00    |'],
    ['%*d|%-*d|%*d|%.*f', ['4', '1', '3', '2', '-3', '3', '1', '2'], '   1|2  |3  |2.0'],
    ['%c%c|%3c|', ['cat', 'at', 'z'], 'ca|  z|'],
    ['100%%', [], '100%'],
  ])('formats %s', (format, args, result) => {
    expect(printf(format, args)).toEqual({ text: result, problems: [], unused: [] });
  });

  it('uses the format again while there are arguments', () => {
    expect(printf('%s=%d;', ['a', '1', 'b']).text).toBe('a=1;b=0;');
    expect(printf('hello', ['a', 'b'])).toMatchObject({ text: 'hello', unused: ['a', 'b'] });
  });

  it.each<[string, string[], string]>([
    ['a\\tb\\n', [], 'a\tb\n'],
    ['\\x41\\102\\\\n', [], 'AB\\n'],
    ['\\xc3\\xa9', [], 'é'],
    ['\\q\\', [], '\\q\\'],
    ['%s', ['a\\n'], 'a\\n'],
    ['%b|', ['a\\n\\0101'], 'a\nA|'],
    ['one\\ctwo', [], 'one'],
    ['\\t\\c%s', ['x'], '\t'],
    ['%b-%s\\n', ['a\\cb', 'x'], 'a'],
  ])('reads the escapes of %s', (format, args, result) => {
    expect(printf(format, args).text).toBe(result);
  });

  it('counts what is no number as zero, and says so', async () => {
    const machine = await createMachine();
    expect(await machine.run('printf "%d,%.1f\\n" tuna 1x')).toEqual({
      out: '0,0.0\n',
      err: 'printf: tuna: not a number\nprintf: 1x: not a number\n',
      status: 1,
    });
  });

  it('stops at a conversion it does not know', async () => {
    const machine = await createMachine();
    expect(await machine.run('printf "a %q b"')).toMatchObject({ out: 'a ', status: 1 });
  });

  it('works in a pipe and takes dashes as they are', async () => {
    const machine = await createMachine();
    expect((await machine.run('printf "%s\\n" b a | sort')).out).toBe('a\nb\n');
    expect((await machine.run('printf -- "-%s-" x')).out).toBe('-x-');
    expect((await machine.run('printf')).status).toBe(2);
  });
});
