import { defineCommand, type Command } from '../commands/types.ts';
import { UsageError } from '../terminal/errors.ts';
import type { GameDefinition } from './types.ts';

export type { GameDefinition, PictureGame } from './types.ts';

const files = import.meta.glob<GameDefinition>('./*/index.ts', {
  eager: true,
  import: 'default',
});

export const games: readonly GameDefinition[] = Object.values(files).sort((a, b) =>
  a.title.localeCompare(b.title),
);

/** Every game gets a command with its own name, a manual page included. */
export const gameCommand = (game: GameDefinition): Command => ({
  ...defineCommand({
    name: game.id,
    summary: game.summary,
    since: game.since,
    description: `${game.rules}\n\n${game.controls.map(([keys, action]) => `${keys}: ${action}`).join('\n')}`,
    args: [
      { name: 'level', optional: true, complete: game.levels, summary: game.levels.join(', ') },
    ],
    examples: [
      { command: game.id, note: 'play a round', interactive: true },
      ...(game.levels.length > 1
        ? [
            {
              command: `${game.id} ${game.levels.at(-1)!}`,
              note: 'for people with nine lives',
              interactive: true,
            },
          ]
        : []),
    ],
    ...(game.macan ? { macan: game.macan } : {}),
    seeAlso: ['achievements'],
    async run({ args, tty, signal, stderr, name }) {
      const level = args[0] ? game.levels.indexOf(args[0]) : 0;
      if (level < 0) throw new UsageError(`level must be one of: ${game.levels.join(', ')}`);
      if (!tty) {
        stderr.write(`${name}: needs a screen and somebody to play\n`);
        return 1;
      }
      await tty.open(game.app ?? 'arcade', { id: game.id, level }, signal);
      return 0;
    },
  }),
  category: 'games',
});
