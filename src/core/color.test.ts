import { describe, expect, it } from 'vitest';
import { contrast, parseColor, toHex, toHsl, toOklch, type Rgb } from './color.ts';

const read = (text: string): Rgb => parseColor(text)!.color;

describe('colours', () => {
  it.each(['#000000', '#ffffff', '#39ff14', '#663399', '#808080', '#123456', '#ff0001'])(
    'brings %s there and back',
    (hex) => {
      const color = read(hex);
      const [h, s, l] = toHsl(color);
      const [L, C, H] = toOklch(color);
      expect(toHex(read(`hsl(${h}, ${s * 100}%, ${l * 100}%)`))).toBe(hex);
      expect(toHex(read(`oklch(${L} ${C.toFixed(6)} ${H})`))).toBe(hex);
      expect(parseColor(`oklch(${L} ${C.toFixed(6)} ${H})`)!.clipped).toBe(false);
    },
  );

  it.each([
    ['#f00', '#ff0000'],
    ['RebeccaPurple', '#663399'],
    ['tomato', '#ff6347'],
    ['rgb(57, 255, 20)', '#39ff14'],
    ['rgb(100% 0% 50%)', '#ff0080'],
    ['hsl(120deg, 100%, 25%)', '#008000'],
    ['hsl(-240 100% 50%)', '#00ff00'],
    ['oklch(100% 0 0)', '#ffffff'],
    ['oklch(62.8% 0.2577 29.23)', '#ff0000'],
  ])('reads %s', (text, hex) => {
    expect(toHex(read(text))).toBe(hex);
  });

  it('says when a colour does not fit on a screen', () => {
    expect(parseColor('oklch(90% 0.4 150)')!.clipped).toBe(true);
  });

  it('knows the contrast of known pairs', () => {
    expect(contrast(read('black'), read('white'))).toBeCloseTo(21, 5);
    expect(contrast(read('white'), read('white'))).toBe(1);
    expect(contrast(read('#767676'), read('white'))).toBeCloseTo(4.54, 2);
    expect(contrast(read('red'), read('white'))).toBeCloseTo(4.0, 2);
  });

  it.each([
    '',
    'blurple',
    'constructor',
    '#12',
    '#1234',
    '#ggg',
    'rgb(1, 2)',
    'rgb(256, 0, 0)',
    'rgb(a, b, c)',
    'hsl(0, 101%, 50%)',
    'oklch(2 0 0)',
    'cmyk(0 0 0)',
  ])('refuses "%s"', (text) => {
    expect(parseColor(text)).toBeUndefined();
  });
});
