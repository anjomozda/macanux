# Development

## Setup

You need [Node.js](https://nodejs.org) 22.18 or newer. The scripts are TypeScript files that Node
runs directly, so an older version will not do. CI uses the version in `.nvmrc`.

```sh
npm install
npm run dev
```

`npm install` also points git to `.githooks`, where a small script checks commit messages.

| Command                          | What it does                                                      |
| -------------------------------- | ----------------------------------------------------------------- |
| `npm run dev`                    | Development server with live reload                               |
| `npm run build`                  | The finished site in `dist/`                                      |
| `npm run preview`                | Serves `dist/`, offline copy included                             |
| `npm run check`                  | Types, lint, format, tests, docs, backlog and build, side by side |
| `npm run check -- lint test`     | Only some of them                                                 |
| `npm test`, `npm run test:watch` | Unit and integration tests                                        |
| `npm run e2e`                    | Tests in Chromium. `BROWSERS=all` adds Firefox and Safari         |
| `npm run format`                 | Prettier                                                          |
| `npm run docs`                   | Rewrites `docs/commands.md` and the marked parts of other pages   |
| `npm run brand`                  | Draws logos, icons and banners from the sprites                   |
| `npm run screens`                | Photographs and films a finished build for the README             |
| `npm run train -- help`          | The task queue, see [AUTOMATION.md](AUTOMATION.md)                |

Browser tests need a browser once: `npx playwright install chromium`.

## Where things are

```text
src/core/           events, settings, statistics, the System object
src/filesystem/     the disk, and what is on it at the beginning (seed/disk)
src/terminal/       shell, line editor, screen, sessions
src/commands/       one file per command, in a directory per category
src/mascot/         sprites, moods, reactions
src/apps/           full-screen programs: nano, less, settings, calendar, matrix, sky, arcade ...
                    (sky draws the scenes in sky/scenes, one file each)
src/games/          games, which only know their own rules
src/achievements/   one file per achievement
src/story/          the nine lives
src/themes/         one file per theme
src/boot/, src/ui/  what you see
src/storage/        IndexedDB, or memory when there is none
automation/         the train that brings finished tasks to main
roadmap/            the tasks
scripts/            build, documentation, brand, release
tests/e2e/          tests in a real browser
```

Unit tests stand next to the file they test. [ARCHITECTURE.md](ARCHITECTURE.md) explains how the
parts work together.

## Adding a command

Create `src/commands/<category>/<name>.ts`. The directory decides the category. Files that begin
with an underscore are helpers and not commands.

```ts
import { UsageError } from '../../terminal/errors.ts';
import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'knock',
  summary: 'knock on something',
  since: '0.2.0',
  description: 'Longer explanation for the manual page.',
  args: [{ name: 'what', complete: ['door', 'box'] }],
  flags: {
    times: { short: 'n', type: 'number', value: 'times', default: 2, summary: 'how often' },
  },
  examples: [{ command: 'knock box -n 3', note: 'politely' }],
  macan: 'Occupied.',
  seeAlso: ['pet'],
  async run({ args, flags, print, style, sleep, tty }) {
    if (flags.times < 1) throw new UsageError('once is the minimum');
    for (let i = 0; i < flags.times; i++) {
      print(style.green(`*knock on the ${args[0]}*`));
      if (tty) await sleep(300);
    }
  },
});
```

That is everything. Parsing, `--help`, the manual page, completion, `help`, the documentation and
a set of tests come from this description. Then run `npm run docs`.

Some rules, most of which are tested:

- The summary starts in lower case, has no full stop and at most 64 characters.
- Every example runs in the tests, in a fresh machine. Mark those that need a person with
  `interactive: true`, and those that end with another status with `status: 1`.
- Print text with `print`, problems with `complain` (goes on, status 1) or `throw new UsageError`
  (stops, status 2). Return a number for any other status.
- Colours come from `style` and disappear in pipes. Never write colour codes by hand.
- `tty` is `undefined` when nobody is watching. Animations need it, and have to be short or
  absent when `system.reducedMotion` is set.
- Luck comes from `system.rng` and time from `system.now()`, so that tests can choose both.
- Read files with `sources` or `inputLines` from `_files.ts`. Then the command also understands
  pipes, `-` and several files.
- Commands that print a lot call `await stdout.drain()` now and then.
- `eval`, `new Function` and HTML from strings are forbidden, also by the linter.

A test needs a machine, which takes a few milliseconds:

```ts
import { expect, it } from 'vitest';
import { createMachine } from '../../testing/machine.ts';

it('knocks', async () => {
  const machine = await createMachine();
  const { out, err, status } = await machine.run('knock box -n 1');
  expect(out).toBe('*knock on the box*\n');
});
```

`machine.run(line, { input: 'text' })` fills standard input, `{ tty: { columns: 38 } }` pretends
that somebody watches on a phone, and `machine.advance(60)` lets a minute pass.

## Adding a game

A game is a directory in `src/games/` with two files. `index.ts` describes it with `defineGame`,
the other one holds the rules. The arcade gives it a command, a start screen, levels, pause, high
scores, keyboard and touch controls.

A game implements the `Game` interface in `src/games/types.ts`: `start`, `input`, `update(dt)` and
`draw(frame)`. It never touches the keyboard, storage or React, which makes it easy to test: feed
it inputs, let time pass, look at the score. `src/games/snake/` is a complete example. The rules of
old games are free to use. Their graphics, names and sounds are not, so make your own.

A game made of fields and text, where every field should be a button that a screen reader can read,
does not need the arcade. It names an app of its own instead (`app: 'minesweeper'` in place of
`load`). The rules still live in `src/games/`, the screen in `src/apps/`.

## Adding a theme

Copy a file in `src/themes/`, change the colours and the `id`. `theme` and `settings` list it by
themselves. Text needs a contrast of at least 4.5 to 1 against the background.

## Adding an achievement

One file in `src/achievements/list/`. Either it counts something that is in the statistics:

```ts
export default defineAchievement({
  id: 'cat-person',
  title: 'Cat Person',
  description: 'Pet Macan 10 times.',
  tier: 'common',
  counter: 'macan.pet',
  target: 10,
});
```

or it waits for an event, with `on` and an optional `when`. The events are listed in
`src/core/events.ts`. Every command counts as `command.<name>`, every game as `game.<id>.played`.

## Teaching Macan something

He reacts to events. A file in `src/mascot/reactions/` holds a list for one event, and the first
entry that fits is used:

```ts
export default defineReactions('sudo', [
  { when: ({ recent }) => recent(300) >= 5, say: ['Asking more often does not help.'] },
  { pose: 'angry', say: ['Permission denied. I am the administrator.'] },
]);
```

`chance` makes him moody, `cooldown` keeps him from repeating himself, and `direct` marks answers
that he gives even when he is set to quiet. Several files may talk about the same event.

His voice: short sentences, dry, a little rude, never mean. He is a cat. He does not explain
jokes, does not use exclamation marks when he is awake, and he would never admit that he likes
you. New poses are drawn as text in `src/mascot/sprites.ts`.

## Style of the interface

- Black and green. The palette is in `src/themes/phosphor.ts`, and components only use its names.
- Everything stands in the grid of the terminal. No cards, no shadows, no round buttons, no emoji.
- Effects are for the mood. Text has to be readable without squinting, and every strong effect can
  be switched off in `settings`.
- Every line has to survive a width of 38 characters. Look at both, a phone and a large screen.

## Commits

One change per commit, in the format of [Conventional Commits](https://www.conventionalcommits.org):

```text
feat(text): turn lines around with rev

What somebody should know who reads this in a year. Leave it out when the header says it all.
```

The types are `feat`, `fix`, `perf`, `refactor`, `style`, `test`, `docs`, `build`, `ci`, `chore`
and `revert`. Users read `CHANGELOG.md`, so write its entries for them.

## Releases

```sh
npm run release -- 0.2.0             # version, changelog, commit and tag, nothing is pushed
npm run release -- 0.2.0 --publish   # also pushes, and creates the release on GitHub
```

The release workflow checks the tag once more and attaches the built site as a zip file.

## Publishing

Every push to `main` that passes the checks is published on GitHub Pages and, when the secret
exists, on Firebase Hosting. `deploy.yml` builds once and puts the same files on both.

**GitHub Pages** needs one setting: _Settings, Pages, Source: GitHub Actions_.

**Firebase Hosting** needs a service account in the secret `FIREBASE_SERVICE_ACCOUNT_MACANUX`. The
Firebase CLI creates both:

```sh
npx firebase-tools init hosting:github
```

Answer with the name of the repository, and with _no_ to the questions about a build script and
about deploying on merge. The workflow files that it writes are not needed here, so delete them.
Without the secret, only GitHub Pages is updated automatically, and a release for Firebase can be
made by hand:

```sh
npm run build && npx firebase-tools deploy --only hosting
```

Files with a hash in their name are cached forever, everything else is checked on every visit.
The headers are in `firebase.json`.
