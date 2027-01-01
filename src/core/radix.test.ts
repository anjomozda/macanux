import { describe, expect, it } from 'vitest';
import { parseWhole } from './radix.ts';

describe('whole numbers', () => {
  it.each([
    ['0', 0n],
    ['42', 42n],
    ['007', 7n],
    ['0x2a', 42n],
    ['0X2A', 42n],
    ['0o52', 42n],
    ['0b101010', 42n],
    ['18446744073709551616', 2n ** 64n],
  ])('%s', (text, value) => {
    expect(parseWhole(text)).toBe(value);
  });

  it.each(['', ' ', '-1', '1.5', '1e3', '0x', '0xg', '0o8', '0b2', 'ff', '1 2', '1n'])(
    '"%s" is not one',
    (text) => {
      expect(parseWhole(text)).toBeUndefined();
    },
  );
});
