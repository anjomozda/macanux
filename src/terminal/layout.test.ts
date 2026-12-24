import { describe, expect, it } from 'vitest';
import { ansi, AnsiParser, plain, stripAnsi } from './ansi.ts';
import { table, visibleWidth, wrapStyled } from './layout.ts';

/** What a reader sees: the text of every piece with its colour and its link. */
function pieces(lines: readonly string[]) {
  const parser = new AnsiParser();
  return lines.map((line) =>
    parser.parse(line).map(({ text, style, link }) => [text, style.color, link]),
  );
}

describe('wrapStyled', () => {
  it('breaks between words', () => {
    expect(wrapStyled('nine lives and one cat', 10)).toEqual(['nine lives', 'and one', 'cat']);
  });

  it('leaves alone what fits, spaces included', () => {
    expect(wrapStyled('a  b', 10)).toEqual(['a  b']);
  });

  it('splits words that are too long for any line', () => {
    expect(wrapStyled('meooooooooow meow', 8)).toEqual(['meoooooo', 'ooow', 'meow']);
  });

  it('does not count colours, and continues them on the next line', () => {
    const lines = wrapStyled(`${ansi.muted('black cat')} ${ansi.green('sleeps')}`, 6);
    expect(lines.map(stripAnsi)).toEqual(['black', 'cat', 'sleeps']);
    expect(pieces(lines)).toEqual([
      [['black', 'muted', undefined]],
      [['cat', 'muted', undefined]],
      [['sleeps', 'green', undefined]],
    ]);
  });

  it('keeps both halves of a link clickable', () => {
    const lines = wrapStyled(ansi.command('man cat', 'black cat'), 5);
    expect(pieces(lines)).toEqual([
      [['black', undefined, 'cmd:man cat']],
      [['cat', undefined, 'cmd:man cat']],
    ]);
  });
});

describe('table', () => {
  const rows = [
    ['Tab', 'finish a word'],
    ['Ctrl+R', 'search what you typed before'],
  ];

  it('keeps every row on one line without a width', () => {
    expect(table(rows)).toEqual(['Tab     finish a word', 'Ctrl+R  search what you typed before']);
  });

  it('continues the last column below itself', () => {
    expect(table(rows, { width: 24 })).toEqual([
      'Tab     finish a word',
      'Ctrl+R  search what you',
      '        typed before',
    ]);
  });

  it('puts the last column on lines of its own when there is no room beside the others', () => {
    expect(table([['a long name', plain.muted('and its text')]], { width: 18 })).toEqual([
      'a long name',
      '    and its text',
    ]);
  });

  it('never gets wider than it may be', () => {
    for (let width = 12; width < 60; width++) {
      for (const line of table(rows, { width }))
        expect(visibleWidth(line)).toBeLessThanOrEqual(width);
    }
  });
});
