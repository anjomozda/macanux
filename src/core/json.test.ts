import { describe, expect, it } from 'vitest';
import { JsonError, parseJson, parsePath, printJson, step } from './json.ts';

const SAMPLES: unknown[] = [
  {},
  [],
  '',
  0,
  -1.5e-9,
  true,
  null,
  [[[]], {}],
  { a: 1, b: [true, false, null], c: { d: 'x \u0000 "quotes" \\ \n \u{1f408}' } },
];

describe('JSON', () => {
  it.each(SAMPLES)('agrees with the browser about %j', (value) => {
    const pretty = JSON.stringify(value, null, 2);
    expect(printJson(parseJson(pretty))).toBe(pretty);
    expect(printJson(parseJson(pretty), { compact: true })).toBe(JSON.stringify(value));
  });

  it('does not touch numbers', () => {
    const exact = '[12345678901234567890,1.10,1E400,-0]';
    expect(printJson(parseJson(exact), { compact: true })).toBe(exact);
  });

  it('sorts keys at every depth, but no lists', () => {
    const node = parseJson('{"b":[3,1],"a":{"d":1,"c":2}}');
    expect(printJson(node, { compact: true, sort: true })).toBe('{"a":{"c":2,"d":1},"b":[3,1]}');
  });

  it.each([
    ['', 0, /ends too early/],
    ['{"a":1,}', 6, /comma too many/],
    ['[1 2]', 3, /comma is missing/],
    ['{"a" 1}', 5, /colon is missing after "a"/],
    ['{a:1}', 1, /double quotes/],
    ["['x']", 1, /double quotes/],
    ['[tru]', 1, /"tru" is not a value/],
    ['[01]', 1, /"01" is not a value/],
    ['[1', 0, /never closed/],
    ['["abc', 1, /never closed/],
    ['["\\x"]', 2, /no such escape/],
    ['["\t"]', 2, /cannot be seen/],
    ['{} {}', 3, /after the end/],
    ['[1] // done', 4, /no comments/],
    ['[}', 1, /not expected/],
    ['['.repeat(9999), 500, /too many brackets/],
  ])('finds the mistake in %j', (source, position, message) => {
    expect(() => parseJson(source)).toThrow(message);
    try {
      parseJson(source);
    } catch (error) {
      expect((error as JsonError).position).toBe(position);
      expect(() => JSON.parse(source) as unknown).toThrow();
    }
  });

  it('reads paths', () => {
    expect(parsePath('users.0.name')).toEqual(['users', '0', 'name']);
    expect(parsePath('.users[0]["full name"].x')).toEqual(['users', '0', 'full name', 'x']);
    expect(parsePath('scripts["a.b"][-1]')).toEqual(['scripts', 'a.b', '-1']);
    expect(parsePath('.')).toEqual([]);
    expect(() => parsePath('a..b')).toThrow(JsonError);
    expect(() => parsePath('a[')).toThrow(JsonError);
  });

  it('walks into values', () => {
    const list = parseJson('[1,2,3]');
    expect(step(list, '-1')).toEqual({ kind: 'word', text: '3' });
    expect(step(list, '3')).toBeUndefined();
    expect(step(list, 'length')).toBeUndefined();
    expect(step(parseJson('{"a":1,"a":2}'), 'a')).toEqual({ kind: 'word', text: '2' });
    expect(step(parseJson('{}'), 'constructor')).toBeUndefined();
  });
});
