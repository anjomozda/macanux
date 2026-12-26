# Roadmap

Macanux has nine lives before it is finished. Every version from 0.1 to 0.9 is one of them, and
1.0 is what comes after.

<!-- prettier-ignore-start -->
<!-- progress:start -->

| Milestone | Planned for | Progress | Tasks |
| --- | --- | --- | --- |
| 0.2.0 Second Life | January 2027 | `██░░░░░░░░░░░░░░░░░░` | 13 of 120 |
| 0.3.0 Third Life | February 2027 | `░░░░░░░░░░░░░░░░░░░░` | 0 of 30 |

<!-- progress:end -->
<!-- prettier-ignore-end -->

The table counts tasks that are described in detail in [`roadmap/backlog/`](roadmap/backlog).
Later versions only have their goals so far. Their tasks are written when they come closer,
because plans that are too old are fiction. Dates are intentions, not promises.

## 0.1.0 First Life

December 2026. _A machine that boots, a shell that works, a cat that watches._

- Boot sequence, terminal with tabs, history, completion, pipes and redirection
- A disk that remembers, with trash and backup
- Macan: fourteen poses, moods, comments and the first hidden life
- Snake, digital rain, achievements, settings and three themes
- Works offline and on a phone

## 0.2.0 Second Life

January 2027. _Tools within reach._

- Small utilities: calc, convert, uuid, dice, random, timestamp, base64, json and more
- Text tools: cut, tr, nl, tac, rev, seq, tee, paste, fold
- Disk tools: stat, file, du, df, diff
- Macan reacts to more of what you do

## 0.3.0 Third Life

February 2027. _Things that remember._

- timer, alarm, stopwatch, countdown and pomodoro that survive a reload
- todo, notes and calendar, stored as ordinary files
- Notifications inside the machine
- A screensaver, and the first arcade games next to Snake

## 0.4.0 Fourth Life

March 2027. _A shell you can program._

- Scripts with if, for, while and functions
- Developer tools: regex, color, markdown, qrcode, hash, http status codes
- A real pager and a better editor with syntax colours
- Job control: ps, kill, top and commands in the background

## 0.5.0 Fifth Life

April 2027. _The cat gets a life of his own._

- Personality, sleep schedule, inventory, experience and rare events
- fish, adopt, gifts and a room that he furnishes
- Fifty achievements, statistics and a profile
- More animations, and a voice made of small beeps

## 0.6.0 Sixth Life

May 2027. _The arcade opens._

- Pong, Minesweeper, Sudoku, Memory, Hangman, Blackjack, Maze, 2048 and a space game
- Difficulty levels, statistics and daily challenges
- Replays of your best runs

## 0.7.0 Seventh Life

June and July 2027. _startx._

- A desktop with windows, snapping, workspaces and a task bar
- Files, Terminal, Editor, Calculator, Calendar, Notes and Settings as apps
- Tiling mode for people who do not like the mouse

## 0.8.0 Eighth Life

August 2027. _Make it yours._

- A theme editor, custom prompts, sounds and boot screens
- Hidden boot modes
- Import and export of everything you changed

## 0.9.0 Ninth Life

September and October 2027. _The whole story._

- All nine lives can be found, and there is more than one ending
- Chess, a small role-playing game and a music player
- Productivity apps that talk to each other

## 1.0.0 What Comes After

November and December 2027. _Polish, until it purrs._

- Performance, accessibility and offline behaviour reviewed from top to bottom
- A hundred achievements
- Complete documentation

## Always

- Terminal commands keep working in pipes, on phones and without a network.
- Nothing you wrote is lost when a new version arrives.
- Files stay in your browser. There is no plan for an account, and never will be one you need.

## How to follow or change it

Inside of Macanux, `roadmap` and `changelog` print the current state. In the repository,
`npm run train -- status` shows all numbers, `npm run train -- next 5` the next tasks, and
`npm run train -- add` writes a new one. [docs/AUTOMATION.md](docs/AUTOMATION.md) explains the
fields. Ideas are welcome as an
[issue](https://github.com/anjomozda/macanux/issues/new/choose).
