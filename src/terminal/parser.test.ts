import { describe, expect, it } from 'vitest';
import { FileSystem } from '../filesystem/vfs.ts';
import { expandToString, expandWord, type ExpansionContext } from './expand.ts';
import { literalOf, tokenize, type WordToken } from './lexer.ts';
import { parse } from './parser.ts';

const words = (input: string, aliases?: Map<string, string>) =>
  parse(input, aliases).map((pipeline) => ({
    connector: pipeline.connector,
    commands: pipeline.commands.map((command) => command.words.map((word) => literalOf(word))),
  }));

describe('command line parsing', () => {
  it('splits words, honouring quotes and escapes', () => {
    expect(words(`echo "two words" 'a "b"' c\\ d e""f`)).toEqual([
      { connector: ';', commands: [['echo', 'two words', 'a "b"', 'c d', 'ef']] },
    ]);
  });

  it('keeps an empty argument', () => {
    expect(words('echo ""')[0]?.commands[0]).toEqual(['echo', '']);
  });

  it('builds pipelines and lists', () => {
    expect(words('a | b && c || d; e')).toEqual([
      { connector: ';', commands: [['a'], ['b']] },
      { connector: '&&', commands: [['c']] },
      { connector: '||', commands: [['d']] },
      { connector: ';', commands: [['e']] },
    ]);
  });

  it('works without spaces around operators', () => {
    expect(words('a|b>c&&d')).toHaveLength(2);
  });

  it('ignores comments, blank lines and trailing semicolons', () => {
    expect(words('a # b | c')).toEqual([{ connector: ';', commands: [['a']] }]);
    expect(words(' ; ;')).toEqual([]);
    expect(words('a;')).toHaveLength(1);
  });

  it('reads redirections in every form', () => {
    const [pipeline] = parse('sort < in > out 2>&1 2>> err &> all');
    expect(pipeline?.commands[0]?.redirects.map((r) => [r.stream, r.append, r.merge])).toEqual([
      ['stdin', false, false],
      ['stdout', false, false],
      ['stderr', false, true],
      ['stderr', true, false],
      ['both', false, false],
    ]);
  });

  it('separates assignments from the command they belong to', () => {
    const [pipeline] = parse('A=1 B="x y" echo C=3');
    const command = pipeline?.commands[0];
    expect(command?.assignments.map((a) => [a.name, literalOf(a.value)])).toEqual([
      ['A', '1'],
      ['B', 'x y'],
    ]);
    expect(command?.words.map(literalOf)).toEqual(['echo', 'C=3']);
  });

  it.each([
    ['| a', /nothing in front of "\|"/],
    ['a |', /nothing after "\|"/],
    ['a &&', /nothing after "&&"/],
    ['a | | b', /nothing in front of/],
    ['echo "x', /closing quote/],
    ["echo 'x", /closing quote/],
    ['a >', /needs a file name/],
    ['echo $(ls', /missing "\)"/],
    ['echo ${a b}', /bad substitution/],
    ['sleep 5 &', /background jobs/],
  ])('explains what is wrong with %j', (input, message) => {
    expect(() => parse(input)).toThrow(message);
  });

  it('accepts unfinished lines in tolerant mode', () => {
    const [, open] = tokenize('cat "my fi', { tolerant: true });
    expect(open).toMatchObject({ openQuote: '"' });
    expect(literalOf(open as WordToken)).toBe('my fi');
  });
});

describe('aliases', () => {
  const aliases = new Map([
    ['ll', 'ls -l'],
    ['ls', 'ls --color'],
    ['top5', 'sort | head -5'],
    ['a', 'b'],
    ['b', 'a'],
  ]);

  it('expands in command position only, through other aliases', () => {
    expect(words('ll ll', aliases)[0]?.commands).toEqual([['ls', '--color', '-l', 'll']]);
    expect(words('cat x | top5', aliases)[0]?.commands).toEqual([
      ['cat', 'x'],
      ['sort'],
      ['head', '-5'],
    ]);
  });

  it('survives aliases that point at each other and respects quotes', () => {
    expect(words('a', aliases)[0]?.commands).toEqual([['a']]);
    expect(words('"ll"', aliases)[0]?.commands).toEqual([['ll']]);
  });
});

describe('expansion', () => {
  const fs = new FileSystem();
  fs.asRoot(() => fs.mkdir('/home/anjo', { parents: true, owner: 'anjo' }));
  for (const name of ['one.txt', 'two.txt', 'three.md']) fs.writeFile(`/home/anjo/${name}`, '');
  const variables: Record<string, string> = { NAME: 'macan', LIST: 'a b  c', EMPTY: '', '?': '0' };
  const context: ExpansionContext = {
    fs,
    cwd: '/home/anjo',
    home: '/home/anjo',
    variable: (name) => variables[name],
    substitute: async (source) => `<${source}>\n\n`,
  };
  const expand = async (input: string) => {
    const out: string[] = [];
    for (const token of tokenize(input)) {
      if (token.type === 'word') out.push(...(await expandWord(token, context)));
    }
    return out;
  };

  it.each<[string, string[]]>([
    ['$NAME ${NAME}s "$NAME!"', ['macan', 'macans', 'macan!']],
    ["'$NAME' \\$NAME", ['$NAME', '$NAME']],
    ['$LIST', ['a', 'b', 'c']],
    ['"$LIST"', ['a b  c']],
    ['x$LIST', ['xa', 'b', 'c']],
    ['$MISSING', []],
    ['"$MISSING"', ['']],
    ['${EMPTY:-nap} ${NAME:-nap}', ['nap', 'macan']],
    ['$? $', ['0', '$']],
    ['~ ~/x "~"', ['/home/anjo', '/home/anjo/x', '~']],
    ['*.txt', ['one.txt', 'two.txt']],
    ['"*.txt"', ['*.txt']],
    ['*.nope', ['*.nope']],
    ['t"*"', ['t*']],
    ['{a,b}{1,2}', ['a1', 'a2', 'b1', 'b2']],
    ['{3..1}', ['3', '2', '1']],
    ['{solo} "{a,b}"', ['{solo}', '{a,b}']],
    ['"$(date)"', ['<date>']],
  ])('%s', async (input, expected) => {
    expect(await expand(input)).toEqual(expected);
  });

  it('gives assignments and redirections exactly one value', async () => {
    const [word] = tokenize('~/$NAME-"$LIST"-*.txt') as WordToken[];
    expect(await expandToString(word!, context)).toBe('/home/anjo/macan-a b  c-*.txt');
  });
});
