# Architecture

Macanux is one page without a server. It has two halves: a machine, which is plain TypeScript and
runs anywhere, and a screen, which is React and only shows what the machine does.

```mermaid
flowchart TB
  subgraph machine [The machine]
    system{{System}} --- disk[FileSystem]
    system --- registry[CommandRegistry]
    system --- macan[Macan]
    system --- rest[Settings, History, Stats,<br/>Achievements, Lives]
    session[Session] --> shell[Shell] --> registry
    session --> output[Screen buffer]
  end
  subgraph page [The page]
    boot[Boot, Off, Asleep]
    terminal[Tabs, lines, input]
    apps[nano, less, arcade ...]
    cat[Macan on the status bar]
  end
  disk --> storage[(Storage)]
  rest --> storage
  output --> terminal
  system --> boot
  macan --> cat
  session --> apps
```

## The machine

`System` (`src/core/system.ts`) owns everything: disk, commands, settings, statistics, the cat.
It gets its clock, its luck and its storage from outside, which is why a test can create a complete
machine in memory and let a week pass in a millisecond.

Parts do not call each other when something happens. They emit an event (`src/core/events.ts`):
a command has finished, somebody asked for `sudo`, a high score was beaten. Statistics,
achievements and Macan listen. This is how the cat can comment on everything without anything
knowing about the cat.

### Finding things

Commands, games, themes, achievements, reactions and chapters are collected with
[`import.meta.glob`](https://vite.dev/guide/features.html#glob-import). A new file is a new
feature. There is no list that has to be extended, so two changes rarely touch the same file. The
daily train depends on that.

### The shell

A line goes through these stages, each in a file of its own in `src/terminal/`:

1. `lexer.ts` splits it into words and operators, and remembers what was quoted.
2. `parser.ts` builds pipelines, connected by `;`, `&&` and `||`.
3. `expand.ts` replaces braces, `~`, `$variables`, `$(commands)` and globs.
4. `shell.ts` connects the streams and runs the commands of a pipeline side by side.

Streams (`streams.ts`) are asynchronous. A reader that has seen enough cancels the pipe, the writer
gets `PipeClosed`, and so `find / | head -3` ends at once. `Ctrl+C` aborts an `AbortSignal`,
and whatever an interrupted command still prints goes nowhere.

Commands print text with ANSI codes, like on a real terminal. `ansi.ts` translates them for the
page, and removes them when the output is a file or a pipe. Links work the same way: `help` prints
an escape sequence that turns a name into something you can tap.

Nothing in here executes JavaScript that somebody typed. Scripts are lines for this shell,
and nothing else.

### The disk

`FileSystem` (`src/filesystem/vfs.ts`) keeps a tree in memory, with owners, permissions and times.
`/proc`, `/dev` and `/bin` are made of devices whose content is calculated when they are read.
Every change is an event that `persistence.ts` collects and writes to IndexedDB in small batches.

The files of a new disk are ordinary files in `src/filesystem/seed/disk`. When a new version brings
new ones, they are added. A file that somebody has changed or deleted is left alone.

`rm` moves things to `~/.trash`. A backup is a single JSON file that is checked completely before
anything is restored from it.

### Macan

`src/mascot/needs.ts` is a pure function of time: energy, hunger and happiness move slowly towards
something harmless, and friendship never goes down. Moods follow from the needs, poses from moods
and events. The sprites are text, one letter per pixel, and everything is drawn from them: the
canvas in the corner, the blocks in `neofetch`, the favicon and the banner of the README.

## The page

React renders what the machine offers through small stores (`src/core/store.ts`) with
`useSyncExternalStore`. There is no other state library.

- Output is a list of lines with styled pieces. It is always rendered as text, never as HTML.
- The page keeps the last 2,000 lines. `less` draws long files in blocks that the browser can skip.
- The input is a real, almost invisible text field on top of the drawn line. This keeps phone
  keyboards, input methods, pasting and screen readers working.
- Apps are loaded when they are opened. Once loaded, they work offline.
- Canvas is used for what moves: digital rain, games and the cat. Effects of the monitor are CSS.
  When a device cannot keep up, the expensive ones are switched off.

## Storage and offline use

`src/storage/` has one interface and two implementations: IndexedDB, and memory for browsers that
do not allow it. When Macanux is open in two browser tabs, the first one may write. The second
one works as well, but saves nothing, and says so.

A service worker (`scripts/pwa/worker.js`) keeps a copy of the site. A new version is downloaded in
the background and takes over at the next `reboot`, never in the middle of something.

## Security

- A strict Content Security Policy: no inline scripts, no `eval`, no other servers.
- Files from outside only come in through `upload` and `restore`, where somebody has to pick them.
- Everything that is read back, from storage or from a backup, is treated as if a stranger had
  written it.

## Decisions

**No state library, no terminal library, no UI kit.** React is the only runtime dependency. A
terminal emulator would have brought a lot of behaviour that a cat does not need, and would have
taken away selection, screen readers and phone keyboards, which the browser gives for free.

**Relative URLs.** The same build works at the root of a domain and below `/macanux/`.

**TypeScript that Node can run.** Scripts, tests and the train have no build step.
