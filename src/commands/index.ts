import { gameCommand, games } from '../games/index.ts';
import { CommandRegistry } from './registry.ts';
import {
  CATEGORIES,
  type Category,
  type Command,
  type CommandDefinition,
  type FlagSpecs,
} from './types.ts';

/** `src/commands/<category>/<name>.ts` is all it takes to add a command. */
const files = import.meta.glob<CommandDefinition<FlagSpecs>>(
  ['./*/*.ts', '!./**/*.test.ts', '!./**/_*.ts'],
  { eager: true, import: 'default' },
);

export function loadCommands(): CommandRegistry {
  const commands = Object.entries(files).map(([path, definition]): Command => {
    const [, category = '', file = ''] = /^\.\/([^/]+)\/([^/]+)\.ts$/.exec(path) ?? [];
    if (!Object.hasOwn(CATEGORIES, category)) throw new Error(`${path}: unknown category`);
    if (definition.name !== file) throw new Error(`${path}: defines "${definition.name}"`);
    return { ...definition, category: category as Category };
  });
  return new CommandRegistry([...commands, ...games.map(gameCommand)]);
}
