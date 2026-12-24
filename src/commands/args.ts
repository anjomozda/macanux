import { closest } from '../core/text.ts';
import { UsageError } from '../terminal/errors.ts';
import type { CommandDefinition, FlagSpec, FlagSpecs } from './types.ts';

export interface ParsedArgs {
  args: string[];
  flags: Record<string, boolean | number | string | undefined>;
  /** `--help` and `--version` work for every command without the command knowing. */
  asks?: 'help' | 'version';
}

type Spec = Pick<CommandDefinition<FlagSpecs>, 'args' | 'flags' | 'passthrough'>;

export function parseArgs(command: Spec, argv: readonly string[]): ParsedArgs {
  const specs: FlagSpecs = command.flags ?? {};
  const byShort = new Map(
    Object.entries(specs).flatMap(([name, spec]) => (spec.short ? [[spec.short, name]] : [])),
  );
  const digits = Object.keys(specs).find((name) => specs[name]?.digits);
  const args: string[] = [];
  const flags: ParsedArgs['flags'] = {};
  for (const [name, spec] of Object.entries(specs)) {
    flags[name] = spec.type ? spec.default : false;
  }

  const set = (name: string, spec: FlagSpec, label: string, value: string | undefined) => {
    if (!spec.type) {
      if (value !== undefined) throw new UsageError(`option ${label} does not take a value`);
      flags[name] = true;
      return;
    }
    if (value === undefined) throw new UsageError(`option ${label} needs a value`);
    if (spec.choices && !spec.choices.includes(value)) {
      throw new UsageError(`${label} must be one of: ${spec.choices.join(', ')}`);
    }
    if (spec.type === 'number') {
      const number = Number(value);
      if (value.trim() === '' || !Number.isFinite(number)) {
        throw new UsageError(`${label} needs a number, not "${value}"`);
      }
      flags[name] = number;
    } else {
      flags[name] = value;
    }
  };

  const rest = [...argv];
  while (rest.length > 0) {
    const arg = rest.shift()!;
    if (arg === '--' && !command.passthrough) {
      args.push(...rest);
      break;
    }

    if (arg.startsWith('--') && arg.length > 2) {
      const [, name = '', value] = /^--([^=]*)(?:=(.*))?$/s.exec(arg) ?? [];
      const spec = Object.hasOwn(specs, name) ? specs[name] : undefined;
      if (spec) {
        set(name, spec, `--${name}`, spec.type && value === undefined ? rest.shift() : value);
      } else if ((name === 'help' || name === 'version') && value === undefined) {
        if (!command.passthrough || argv.length === 1) return { args, flags, asks: name };
        args.push(arg);
      } else if (command.passthrough) {
        args.push(arg);
      } else {
        const suggestion = closest(name, [...Object.keys(specs), 'help', 'version']);
        throw new UsageError(
          `unknown option --${name}${suggestion ? `. Did you mean --${suggestion}?` : ''}`,
        );
      }
      continue;
    }

    if (arg.startsWith('-') && arg.length > 1) {
      if (digits && /^-\d+$/.test(arg)) {
        flags[digits] = Number(arg.slice(1));
        continue;
      }
      const known = [...arg.slice(1)].every((char) => byShort.has(char));
      if (!known && command.passthrough) {
        args.push(arg);
        continue;
      }
      for (let i = 1; i < arg.length; i++) {
        const short = arg[i]!;
        const name = byShort.get(short);
        const spec = name === undefined ? undefined : specs[name];
        if (name === undefined || !spec) throw new UsageError(`unknown option -${short}`);
        if (spec.type) {
          // `-n5` and `-n 5` mean the same.
          set(name, spec, `-${short}`, arg.slice(i + 1) || rest.shift());
          break;
        }
        set(name, spec, `-${short}`, undefined);
      }
      continue;
    }

    args.push(arg);
  }

  checkCount(command, args);
  return { args, flags };
}

function checkCount(command: Spec, args: readonly string[]): void {
  const specs = command.args ?? [];
  const missing = specs.filter((spec) => !spec.optional)[args.length];
  if (missing) throw new UsageError(`missing <${missing.name}>`);
  if (args.length > specs.length && !specs.at(-1)?.many) {
    throw new UsageError(
      specs.length === 0
        ? `takes no arguments, but got "${args[0]!}"`
        : `too many arguments, starting at "${args[specs.length]!}"`,
    );
  }
}
