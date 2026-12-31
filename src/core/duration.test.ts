import { describe, expect, it } from 'vitest';
import { formatDuration, parseDuration } from './duration.ts';

describe('durations', () => {
  it.each([
    ['90', 90],
    ['90s', 90],
    ['1m', 60],
    ['10 minutes', 600],
    ['1.5h', 5400],
    ['1h30m', 5400],
    ['1h 30m 5s', 5405],
    ['2 hours 5 min', 7500],
    ['1d', 86_400],
    ['1:30', 90],
    ['1:30:00', 5400],
    ['0:05', 5],
    ['25:00:00', 90_000],
    ['10M', 600],
    ['0', 0],
  ])('%s is %d seconds', (text, seconds) => {
    expect(parseDuration(text)).toBe(seconds);
  });

  it.each([
    '',
    'soon',
    '5 eggs',
    '1:75',
    '1:2:3:4',
    '30m1h',
    '1m2m',
    '90 5',
    '-5',
    'm',
    '1h30',
    '1,5h',
  ])('"%s" is none', (text) => {
    expect(parseDuration(text)).toBeUndefined();
  });

  it('are written without what is zero', () => {
    expect([600, 90, 5400, 0, 5].map(formatDuration)).toEqual([
      '10m',
      '1m 30s',
      '1h 30m',
      '0s',
      '5s',
    ]);
  });
});
