import { beforeEach, describe, expect, it } from 'vitest';
import { seededRng } from '../../core/random.ts';
import { createMachine, type Machine } from '../../testing/machine.ts';
import { think } from './lorem.ts';

let machine: Machine;
beforeEach(async () => {
  machine = await createMachine();
});
const lorem = async (options = '') => (await machine.run(`lorem ${options}`)).out;
const sentencesIn = (text: string) => text.trim().split(/(?<=\.) /);

describe('lorem', () => {
  it('writes sentences', () => {
    const thoughts = think(seededRng(1));
    let last = '';
    for (let i = 0; i < 500; i++) {
      const sentence = thoughts.next().value;
      expect(sentence).toMatch(/^[A-Z][^.{}]+\.$/);
      expect(sentence).not.toBe(last);
      last = sentence;
    }
  });

  it('counts paragraphs, sentences and words', async () => {
    const paragraphs = (await lorem('3')).trim().split('\n\n');
    expect(paragraphs).toHaveLength(3);
    for (const paragraph of paragraphs) {
      expect(paragraph).not.toContain('\n');
      expect(sentencesIn(paragraph).length).toBeGreaterThanOrEqual(4);
    }
    expect(sentencesIn(await lorem())).toSatisfy((all: string[]) => all.length <= 7);
    expect(sentencesIn(await lorem('--sentences 4'))).toHaveLength(4);
    for (let words = 1; words < 30; words++) {
      const text = await lorem(`--words ${words}`);
      expect(text.trim().split(' ')).toHaveLength(words);
      expect(text).toMatch(/^[A-Z].*[^.,]\.\n$/);
    }
  });

  it('gives the same text for the same seed', async () => {
    expect(await lorem('2 --seed 9')).toBe(await lorem('2 --seed 9'));
    expect(await lorem('2 --seed 9')).not.toBe(await lorem('2 --seed 10'));
    expect(await lorem()).not.toBe(await lorem());
  });

  it.each(['0', '1.5', 'many', '1001', '2 --words 3', '--words 3 --sentences 1'])(
    'refuses %s',
    async (options) => {
      expect((await machine.run(`lorem ${options}`)).status).toBe(2);
    },
  );
});
