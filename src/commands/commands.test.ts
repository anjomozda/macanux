import { describe, expect, it } from 'vitest';
import { createMachine } from '../testing/machine.ts';
import { stripAnsi } from '../terminal/ansi.ts';
import { CATEGORIES } from './types.ts';

const { system } = await createMachine();
const commands = system.commands.list({ hidden: true });

/** What every command promises. New commands are covered as soon as their file exists. */
describe.each(commands.map((command) => [command.name, command] as const))(
  '%s',
  (name, command) => {
    it('is documented', () => {
      expect(name).toMatch(/^[a-z][a-z0-9-]*$/);
      expect(command.category in CATEGORIES).toBe(true);
      expect(command.summary, 'no full stop, no capital letter').toMatch(/^[^A-Z].*[^.]$/);
      expect(command.summary.length).toBeLessThanOrEqual(64);
      expect(command.since).toMatch(/^\d+\.\d+\.\d+$/);
      expect(command.examples.length).toBeGreaterThan(0);
      const optional = (command.args ?? []).findIndex((arg) => arg.optional);
      expect(
        (command.args ?? [])
          .slice(optional === -1 ? Infinity : optional)
          .every((arg) => arg.optional),
        'required arguments come first',
      ).toBe(true);
      for (const other of command.seeAlso ?? []) {
        expect(system.commands.get(other), `seeAlso: ${other}`).toBeDefined();
      }
      const shorts = Object.values(command.flags ?? {}).flatMap((flag) => flag.short ?? []);
      expect(new Set(shorts).size, 'short flags are unique').toBe(shorts.length);
    });

    it('has a manual page and help that fit on a phone', async () => {
      const machine = await createMachine();
      for (const line of [`man ${name}`, `${name} --help`]) {
        expect(await machine.run(line)).toMatchObject({ status: 0, err: '' });
        const narrow = await machine.run(line, { tty: { columns: 36 } });
        const lines = stripAnsi(narrow.out).split('\n');
        const examples = command.examples.map((example) => `  ${example.command}`);
        expect(lines).toContain(examples[0]);
        const wide = lines.filter((text) => text.length > 36 && !examples.includes(text));
        expect(wide, `${line} does not fit`).toEqual([]);
      }
    });

    it.each(command.examples.filter((example) => !example.interactive))(
      'does what its example says: $command',
      async ({ command: line, status = 0 }) => {
        const machine = await createMachine();
        const result = await machine.run(line);
        expect(result.status, result.err).toBe(status);
        expect(result.out, 'no colours in a pipe').toBe(stripAnsi(result.out));
      },
    );
  },
);
