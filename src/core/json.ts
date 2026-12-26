/**
 * JSON as somebody wrote it. `JSON.parse` would round large numbers and forget where a mistake
 * is, so this reads the text itself.
 */
export type Json =
  | { kind: 'object'; entries: [key: string, value: Json][] }
  | { kind: 'array'; items: Json[] }
  | { kind: 'string'; value: string }
  /** Numbers with all of their digits, true, false and null. */
  | { kind: 'word'; text: string };

export class JsonError extends Error {
  override name = 'JsonError';
  readonly position: number;

  constructor(message: string, position: number) {
    super(message);
    this.position = position;
  }
}

const NUMBER = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y;
const WORD = /[\w$-]+/y;
const ESCAPE = /\\(?:["\\/bfnrt]|u[\da-fA-F]{4})/y;
const MAX_DEPTH = 500;

export function parseJson(source: string): Json {
  let at = 0;
  let depth = 0;

  const fail = (message: string, position = at): never => {
    throw new JsonError(message, position);
  };
  const read = (pattern: RegExp): string | undefined => {
    pattern.lastIndex = at;
    return pattern.exec(source)?.[0];
  };
  const skip = () => {
    while (/[ \t\r\n]/.test(source[at] ?? '')) at++;
    if (source.startsWith('//', at) || source.startsWith('/*', at)) fail('JSON has no comments');
  };

  function value(): Json {
    skip();
    const char = source[at];
    if (char === undefined) return fail('the text ends too early');
    if (char === '"') return { kind: 'string', value: text() };
    if (char === '{' || char === '[') {
      if (++depth > MAX_DEPTH) fail('too many brackets inside of each other');
      const node: Json =
        char === '{'
          ? { kind: 'object', entries: list('}', entry) }
          : { kind: 'array', items: list(']', value) };
      depth--;
      return node;
    }
    if (char === "'") fail('JSON wants double quotes');
    const number = read(NUMBER);
    const word = read(WORD);
    if (number !== undefined && number.length >= (word?.length ?? 0)) {
      at += number.length;
      return { kind: 'word', text: number };
    }
    if (word === undefined) return fail(`"${char}" is not expected here`);
    if (!['true', 'false', 'null'].includes(word))
      fail(`"${word}" is not a value, or needs quotes`);
    at += word.length;
    return { kind: 'word', text: word };
  }

  function entry(): [string, Json] {
    if (source[at] !== '"') fail('a name in double quotes is missing here');
    const key = text();
    skip();
    if (source[at] !== ':') fail(`a colon is missing after "${key}"`);
    at++;
    return [key, value()];
  }

  function list<T>(end: string, item: () => T): T[] {
    const open = at++;
    const items: T[] = [];
    skip();
    if (source[at] === end) {
      at++;
      return items;
    }
    for (;;) {
      skip();
      items.push(item());
      skip();
      const char = source[at];
      if (char === end) {
        at++;
        return items;
      }
      if (char === undefined) fail('this bracket is never closed', open);
      if (char !== ',') fail('a comma is missing here');
      const comma = at++;
      skip();
      if (source[at] === end) fail('there is one comma too many', comma);
    }
  }

  function text(): string {
    const start = at++;
    for (;;) {
      const char = source[at];
      if (char === undefined || char === '\n') return fail('this text is never closed', start);
      if (char === '"') {
        at++;
        return JSON.parse(source.slice(start, at)) as string;
      }
      if (char < ' ') fail('this character cannot be seen and has to be written as an escape');
      if (char === '\\') at += (read(ESCAPE) ?? fail('there is no such escape')).length;
      else at++;
    }
  }

  const root = value();
  skip();
  if (at < source.length) fail('there is something after the end');
  return root;
}

type Paint = (text: string) => string;
export interface JsonStyle {
  key: Paint;
  value: Paint;
  text: Paint;
  sign: Paint;
}

const same: Paint = (text) => text;
const PLAIN: JsonStyle = { key: same, value: same, text: same, sign: same };

export function printJson(
  root: Json,
  options: { compact?: boolean; sort?: boolean; style?: JsonStyle } = {},
): string {
  const { compact = false, sort = false, style = PLAIN } = options;

  const block = (open: string, close: string, items: string[], indent: string): string => {
    if (items.length === 0) return style.sign(open + close);
    if (compact) return style.sign(open) + items.join(style.sign(',')) + style.sign(close);
    const inner = `${indent}  `;
    return `${style.sign(open)}\n${inner}${items.join(`${style.sign(',')}\n${inner}`)}\n${indent}${style.sign(close)}`;
  };

  const print = (node: Json, indent: string): string => {
    switch (node.kind) {
      case 'string':
        return style.text(JSON.stringify(node.value));
      case 'word':
        return style.value(node.text);
      case 'array':
        return block(
          '[',
          ']',
          node.items.map((item) => print(item, `${indent}  `)),
          indent,
        );
      case 'object': {
        const entries = sort
          ? [...node.entries].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
          : node.entries;
        const colon = style.sign(compact ? ':' : ': ');
        return block(
          '{',
          '}',
          entries.map(
            ([key, value]) => style.key(JSON.stringify(key)) + colon + print(value, `${indent}  `),
          ),
          indent,
        );
      }
    }
  };
  return print(root, '');
}

/** `users.0.name`, `users[0].name` or `scripts["test:watch"]` as a list of steps. */
export function parsePath(path: string): string[] {
  const steps: string[] = [];
  const pattern = /\.?(?:\[(?:"((?:[^"\\]|\\.)*)"|(-?\d+))\]|([^.[\]]+))/gy;
  let end = 0;
  for (const [match, quoted, index, name] of path.matchAll(pattern)) {
    steps.push(quoted?.replace(/\\(.)/g, '$1') ?? index ?? name!);
    end += match.length;
  }
  if (end !== path.length && path !== '.') throw new JsonError('this is not a path', end);
  return steps;
}

/** One step into a value. Negative numbers count from the end of a list. */
export function step(node: Json, name: string): Json | undefined {
  if (node.kind === 'object') return node.entries.findLast(([key]) => key === name)?.[1];
  if (node.kind === 'array' && /^-?\d+$/.test(name)) return node.items.at(Number(name));
  return undefined;
}
