import { describe, expect, it } from 'vitest';
import { seededRng } from '../../core/random.ts';
import { GLYPH_HEIGHT, GLYPH_WIDTH, inventGlyph, SIGNS } from './glyphs.ts';
import { LEVELS, Rain } from './rain.ts';

const make = () => new Rain({ columns: 12, rows: 20, glyphs: 64, rng: seededRng(9) });

describe('rain', () => {
  it('starts with a dark screen', () => {
    expect(make().levels.every((level) => level === 0)).toBe(true);
  });

  it('names exactly the cells that changed', () => {
    const rain = make();
    for (let i = 0; i < 80; i++) {
      const levels = [...rain.levels];
      const glyphs = [...rain.glyphs];
      const changed = new Set(rain.step());
      for (const cell of levels.keys()) {
        const same = levels[cell] === rain.levels[cell] && glyphs[cell] === rain.glyphs[cell];
        if (!same) expect(changed.has(cell)).toBe(true);
      }
    }
  });

  it('keeps falling, and never leaves the range of levels', () => {
    const rain = make();
    let lit = 0;
    for (let i = 0; i < 400; i++) {
      rain.step();
      if (i > 60) lit += rain.levels.filter((level) => level > 0).length;
      expect(Math.max(...rain.levels)).toBeLessThanOrEqual(LEVELS);
    }
    expect(lit / 340 / rain.levels.length).toBeGreaterThan(0.25);
  });
});

describe('glyphs', () => {
  it('all have the same size and are never empty', () => {
    const rng = seededRng(1);
    const glyphs = [...SIGNS, ...Array.from({ length: 200 }, () => inventGlyph(rng))];
    for (const glyph of glyphs) {
      expect(glyph).toHaveLength(GLYPH_HEIGHT);
      expect(glyph.every((row) => row.length === GLYPH_WIDTH)).toBe(true);
      expect(glyph.join('')).toContain('#');
    }
  });
});
