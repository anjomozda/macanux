<p align="center">
  <a href="https://macanux.web.app">
    <img src="brand/banner.svg" alt="Macanux. Nine lives. Infinite commands." width="100%">
  </a>
</p>

<p align="center">
  A retro-futuristic operating system that lives in a browser tab.<br>
  It has a terminal, a disk that remembers, games, and a black cat who runs the place.
</p>

<p align="center">
  <a href="https://macanux.web.app"><img src="https://img.shields.io/badge/%E2%96%B6_BOOT_MACANUX-macanux.web.app-00FF41?style=for-the-badge&labelColor=003B00&color=000000" alt="Boot Macanux at macanux.web.app"></a>
</p>

<p align="center">
  <a href="https://github.com/anjomozda/macanux/actions/workflows/ci.yml"><img src="https://github.com/anjomozda/macanux/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI"></a>
  <a href="https://github.com/anjomozda/macanux/releases"><img src="https://img.shields.io/github/v/release/anjomozda/macanux?label=version&labelColor=030703&color=008F11" alt="Latest version"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-008F11?labelColor=030703" alt="MIT license"></a>
  <img src="https://img.shields.io/badge/TypeScript-6-008F11?labelColor=030703&logo=typescript&logoColor=00FF41" alt="TypeScript 6">
  <img src="https://img.shields.io/badge/React-19-008F11?labelColor=030703&logo=react&logoColor=00FF41" alt="React 19">
  <img src="https://img.shields.io/badge/Vite-8-008F11?labelColor=030703&logo=vite&logoColor=00FF41" alt="Vite 8">
  <img src="https://img.shields.io/badge/runtime_dependencies-only_React-008F11?labelColor=030703" alt="React is the only runtime dependency">
</p>

<p align="center">
  <img src="brand/screens/preview.webp" alt="The machine boots, prints neofetch, the cat gets petted, and digital rain falls on him" width="100%">
</p>

```text
█▄ ▄█ ▄▀▀▄ ▄▀▀▀ ▄▀▀▄ █▄ █ █▄ ▄█ ▀▄ ▄▀
█ ▀ █ █▄▄█ █    █▄▄█ █ ▀█ █▄ ▄█   █
█   █ █  █ ▀▄▄▄ █  █ █  █ ▀▄▄▄▀ ▄▀ ▀▄

anjo@macanux:~$ cta welcome.txt
msh: cta: command not found. Did you mean 'cat'?
macan> That was either a typo or a spell. Neither worked.
```

## What is this?

Macanux starts like a computer from a box you found in the basement. There is a BIOS, a prompt,
a disk with files on it, and a user called `anjo`, which is you. The administrator is called
`macan`. He is a cat. `sudo` does what he wants, not what you want.

Nothing you type leaves your browser. There is no account, no server and no tracking. After the
first visit it also works without a network.

## Features

|                      |                                                                                                                               |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| **A real shell**     | Pipes, redirection, quotes, globs, variables, aliases, `&&`, `$(...)`, small scripts, history search, Tab completion and tabs |
| **A disk**           | A Unix-like filesystem in IndexedDB with permissions, hidden files, a trash, upload, download, backup and restore             |
| **Macan**            | A pixel cat with fourteen poses, moods and needs. He comments on your typing and never punishes you for being away            |
| **An old monitor**   | Glow, scanlines, a curved tube and three themes. Every effect can be switched off, and `prefers-reduced-motion` is respected  |
| **Apps in the text** | `nano`, `less`, `settings`, `matrix` and Snake, which is not about a snake                                                    |
| **Achievements**     | Some are obvious, some are hidden, one of them takes nine lives                                                               |
| **A story**          | Somebody used this machine before you. Look for hidden files                                                                  |
| **Phones too**       | A row with the keys that phones do not have, and it can be installed as an app                                                |

<table>
  <tr>
    <td width="66%"><img src="brand/screens/terminal.png" alt="The terminal with neofetch, a pipe and a typing mistake that the cat comments on"></td>
    <td rowspan="2" width="34%"><img src="brand/screens/phone.png" alt="Macanux on a phone, with the mood of the cat"></td>
  </tr>
  <tr>
    <td><img src="brand/screens/matrix.png" alt="Digital rain running down the back of a black cat with green eyes"></td>
  </tr>
</table>

## Commands

Type `help` to see them, `man <command>` to understand them, and Tab when you are lazy.

<!-- commands:start -->

- **The machine itself:** `about` `achievements` `alias` `cal` `changelog` `clear` `date` `echo` `env` `exit` `export` `false` `fullscreen` `help` `history` `hostname` `man` `neofetch` `reboot` `reset` `roadmap` `settings` `shutdown` `sleep` `source` `sudo` `sysinfo` `theme` `time` `true` `unalias` `uname` `unset` `uptime` `version` `which` `whoami`
- **Files and directories:** `backup` `cd` `chmod` `cp` `df` `diff` `download` `du` `file` `find` `ls` `mkdir` `mv` `pwd` `restore` `rm` `rmdir` `sha256sum` `stat` `touch` `trash` `tree` `upload`
- **Reading and slicing text:** `cat` `cut` `fold` `grep` `head` `less` `nano` `nl` `paste` `rev` `sort` `tac` `tail` `tee` `tr` `uniq` `wc`
- **Everyday tools:** `calc` `calendar` `coinflip` `convert` `dice` `notes` `notify` `random` `seq` `timer` `todo`
- **Developer tools:** `ascii` `base64` `binary` `decimal` `hex` `json` `lorem` `timestamp` `urldecode` `urlencode` `uuid`
- **The cat:** `catnip` `feed` `lives` `macan` `meow` `mood` `nap` `pet` `play` `purr` `wake`
- **Things without a purpose:** `banner` `coffee` `cowsay` `fortune` `joke` `magic8ball` `matrix` `quote` `snow` `stars`
- **Games:** `minesweeper` `snake`

<!-- commands:end -->

Not all of them are listed. The full table is in [docs/commands.md](docs/commands.md).

A few lines to begin with:

```sh
neofetch                                      # the machine from its best side
ls -la ~ | grep macan                         # what is he hiding?
echo "feed the cat" >> todo.txt && cat -n todo.txt
grep -rn cat /usr/share | sort | head -5
theme moss                                    # another monitor
pet && feed fish                              # important
```

## Quick start

Open **[macanux.web.app](https://macanux.web.app)** and press any key. That is all. There is a
second copy on [GitHub Pages](https://anjomozda.github.io/macanux/), with a disk of its own.

To run it on your own machine you need [Node.js](https://nodejs.org) 22.18 or newer:

```sh
git clone https://github.com/anjomozda/macanux.git
cd macanux
npm install
npm run dev
```

## Development

| Command         | What it does                                                  |
| --------------- | ------------------------------------------------------------- |
| `npm run dev`   | Starts Macanux with live reload                               |
| `npm run check` | Types, lint, format, tests, docs and build, all side by side  |
| `npm run e2e`   | Tests a real build in a real browser                          |
| `npm run train` | The task queue: `npm run train -- next 5` shows what is ready |
| `npm run docs`  | Writes the parts of the documentation that come from the code |

A new command is one new file. This is a complete one:

```ts
// src/commands/fun/yawn.ts
import { defineCommand } from '../types.ts';

export default defineCommand({
  name: 'yawn',
  summary: 'open your mouth very wide',
  since: '0.2.0',
  examples: [{ command: 'yawn', note: 'it is contagious' }],
  run: ({ print, style }) => print(style.muted('Yaaaawn.')),
});
```

It appears in `help`, in Tab completion and in the documentation, it gets a manual page, and its
examples are tested, all without touching another file. Games, themes, achievements and the
things Macan says work the same way. [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) shows how.

## Architecture

```mermaid
flowchart LR
  keys([Keyboard]) --> session[Session]
  session --> shell[Shell]
  shell --> commands[Commands]
  commands --> system{{System}}
  system --> disk[(Disk)]
  system --> macan[Macan]
  system --> more[Settings, statistics,<br/>achievements, lives]
  disk --> storage[(IndexedDB)]
  macan --> storage
  more --> storage
  commands --> screen[Screen]
  macan --> screen
```

The core knows nothing about React or the DOM, so the whole machine runs inside of a test. The
shell is written from scratch and never executes anything you type as JavaScript. More about
that in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Roadmap

Every version is one of nine lives. Version 0.1 is the first one, 0.9 the last, and 1.0 is what
comes after. Next come more tools for the terminal, then things that remember, a shell you can
program, a cat with a life of his own, an arcade and a desktop with `startx`.

[ROADMAP.md](ROADMAP.md) shows how far it is. Small finished tasks land every day, each of them
tested and in a commit of its own. [docs/AUTOMATION.md](docs/AUTOMATION.md) explains how, and
the [changelog](CHANGELOG.md) says what has changed.

## Documentation

- [Commands](docs/commands.md), all of them, with examples
- [Development](docs/DEVELOPMENT.md): how to add commands, games, themes and cat behaviour
- [Architecture](docs/ARCHITECTURE.md): how the parts fit together, and why
- [Automation](docs/AUTOMATION.md): how finished tasks reach `main`
- [Contributing](CONTRIBUTING.md) and [Security](SECURITY.md)

## Contributing

Ideas, bug reports and pull requests are welcome, also small ones. Start with
[CONTRIBUTING.md](CONTRIBUTING.md). Macan reviews everything by sitting on it.

## Philosophy

- **Everything works.** No dead buttons, no screens that only look like something.
- **Small parts.** One file does one thing, and can be thrown away without breaking the rest.
- **Readable first.** The glow is there for the mood. It never wins against the text.
- **Yours.** Your files stay with you, and `backup` gives you all of them in one readable file.
- **A little strange.** On purpose.

## Credits

Made by [Anjo](https://github.com/anjomozda). Supervised by Macan.

The letters are [JetBrains Mono](https://www.jetbrains.com/lp/mono/) and
[VT323](https://fonts.google.com/specimen/VT323), both under the SIL Open Font License. The logo
and the sprites are original. Macanux is not Linux. It only grew up next to it.

Released under the [MIT license](LICENSE).

<p align="center">
  <img src="brand/macan.svg" alt="Macan, a black pixel cat, blinks and looks around" width="272">
</p>
<p align="center"><sub>Nine lives. Infinite commands.</sub></p>
