import { UsageError } from '../../terminal/errors.ts';
import { attempt } from '../_files.ts';
import { defineCommand } from '../types.ts';

const SHIFT: Record<string, number> = { u: 6, g: 3, o: 0 };
const BITS: Record<string, number> = { r: 4, w: 2, x: 1 };

/** Applies `755`, `+x` or `go-w` to a mode. Undefined when the text makes no sense. */
export function changeMode(mode: number, change: string): number | undefined {
  if (/^[0-7]{3}$/.test(change)) return Number.parseInt(change, 8);
  let next = mode;
  for (const part of change.split(',')) {
    const [, who = '', action, what = ''] = /^([ugoa]*)([+=-])([rwx]*)$/.exec(part) ?? [];
    if (!action) return undefined;
    const targets = who === '' || who.includes('a') ? ['u', 'g', 'o'] : [...who];
    const bits = [...what].reduce((sum, bit) => sum | BITS[bit]!, 0);
    for (const target of targets) {
      const shift = SHIFT[target]!;
      if (action === '+') next |= bits << shift;
      else if (action === '-') next &= ~(bits << shift);
      else next = (next & ~(7 << shift)) | (bits << shift);
    }
  }
  return next;
}

export default defineCommand({
  name: 'chmod',
  summary: 'change who may read, write or run a file',
  since: '0.1.0',
  description:
    'Permissions come in three groups: the owner (u), the group (g) and all others (o). Add them with +, take them away with -, or give all of them at once as three digits.',
  passthrough: true,
  args: [
    { name: 'mode', summary: 'for example +x, go-w or 644' },
    { name: 'file', many: true, complete: 'path' },
  ],
  examples: [
    { command: 'chmod +x Projects/hello/hello.sh', note: 'allow it to run' },
    { command: 'chmod 600 welcome.txt', note: 'only for you' },
  ],
  macan: 'I set everything to 000. It was very quiet.',
  seeAlso: ['ls', 'sudo'],
  run(context) {
    const [change = '', ...files] = context.args;
    if (changeMode(0, change) === undefined) throw new UsageError(`"${change}" is not a mode`);
    for (const name of files) {
      attempt(context, name, () => {
        const file = context.path(name);
        context.fs.chmod(file, changeMode(context.fs.stat(file).mode, change)!);
      });
    }
  },
});
