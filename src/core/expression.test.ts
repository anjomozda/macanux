import { describe, expect, it } from 'vitest';
import { evaluate, ExpressionError, formatNumber } from './expression.ts';

const calc = (source: string) => formatNumber(evaluate(source));

describe('evaluate', () => {
  it.each([
    ['1 + 2 * 3', '7'],
    ['(1 + 2) * 3', '9'],
    ['10 - 4 - 3', '3'],
    ['100 / 10 / 5', '2'],
    ['17 % 5', '2'],
    ['2 ^ 3 ^ 2', '512'],
    ['2 ** 10', '1024'],
    ['-2 ^ 2', '-4'],
    ['(-2) ^ 2', '4'],
    ['2 ^ -1', '0.5'],
    ['--3', '3'],
    ['3 - -3', '6'],
    ['.5 + 1.', '1.5'],
    ['1e3 + 2E-1', '1000.2'],
    ['0xff + 0b101', '260'],
    ['2pi', '6.28318530718'],
    ['2(3 + 4)(1 + 1)', '28'],
    ['sqrt(2)', '1.41421356237'],
    ['sqrt(3^2 + 4^2)', '5'],
    ['max(1, 9, 3) - min(4, 2)', '7'],
    ['round(2.5) + floor(-0.5)', '2'],
    ['log(1000) + ln(e) + log2(8)', '7'],
    ['sin(rad(30))', '0.5'],
    ['deg(PI)', '180'],
    ['6 × 7 − 4 ÷ 2', '40'],
  ])('%s = %s', (source, result) => {
    expect(calc(source)).toBe(result);
  });

  it('hides the noise of floating point numbers', () => {
    expect(calc('0.1 + 0.2')).toBe('0.3');
    expect(calc('1 / 3')).toBe('0.333333333333');
    expect(calc('2 ^ 53 - 1')).toBe('9007199254740991');
    expect(calc('2 ^ 64')).toBe('1.84467440737e+19');
    expect(calc('0 * -1')).toBe('0');
  });

  it.each([
    ['', 0, /nothing to work out/],
    ['2 +', 3, /missing at the end/],
    ['2 + * 3', 4, /number is missing/],
    ['2 3', 2, /sign missing/],
    ['(1 + 2', 0, /never closed/],
    ['1 + 2)', 5, /never opened/],
    ['1, 2', 1, /not expected/],
    ['8 / (4 - 4)', 2, /divided by zero/],
    ['8 % 0', 2, /divided by zero/],
    ['sqr(4)', 0, /Did you mean sqrt/],
    ['sqrt 4', 0, /needs brackets/],
    ['sqrt(4, 9)', 0, /one number, not 2/],
    ['1 + tuna', 4, /do not know "tuna"/],
    ['2 $ 3', 2, /"\$" has no place/],
    ['sqrt(0 - 1)', 0, /not a real number/],
    ['9 ^ 9 ^ 9', 0, /too large/],
  ])('explains what is wrong with "%s"', (source, position, message) => {
    const problem = () => evaluate(source);
    expect(problem).toThrow(ExpressionError);
    expect(problem).toThrow(message);
    try {
      problem();
    } catch (error) {
      expect((error as ExpressionError).position).toBe(position);
    }
  });

  it('survives a thousand brackets', () => {
    expect(() => evaluate('('.repeat(100_000))).toThrow(/too many brackets/);
  });
});
