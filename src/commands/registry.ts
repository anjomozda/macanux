import { CATEGORIES, type Category, type Command } from './types.ts';

/** Knows every command of the system by name and by alias. */
export class CommandRegistry {
  readonly #commands = new Map<string, Command>();
  readonly #aliases = new Map<string, Command>();

  constructor(commands: Iterable<Command> = []) {
    for (const command of commands) this.add(command);
  }

  add(command: Command): void {
    for (const name of [command.name, ...(command.aliases ?? [])]) {
      const owner = this.get(name);
      if (owner) throw new Error(`"${name}" belongs to both ${owner.name} and ${command.name}`);
    }
    this.#commands.set(command.name, command);
    for (const alias of command.aliases ?? []) this.#aliases.set(alias, command);
  }

  get(name: string): Command | undefined {
    return this.#commands.get(name) ?? this.#aliases.get(name);
  }

  /** Commands in alphabetical order. Hidden ones only on request. */
  list(options: { hidden?: boolean; category?: Category } = {}): Command[] {
    return [...this.#commands.values()]
      .filter((command) => options.hidden || !command.hidden)
      .filter((command) => !options.category || command.category === options.category)
      .sort((a, b) => a.name.localeCompare(b.name, 'en'));
  }

  /** Every name a user may be told about, aliases included. */
  names(): string[] {
    return this.list()
      .flatMap((command) => [command.name, ...(command.aliases ?? [])])
      .sort();
  }

  /** Categories that have something to show, in a fixed order. */
  categories(): Category[] {
    return (Object.keys(CATEGORIES) as Category[]).filter(
      (category) => this.list({ category }).length > 0,
    );
  }
}
