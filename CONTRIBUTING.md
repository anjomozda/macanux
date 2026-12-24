# Contributing

Thank you for being here. Macan pretends that he has not noticed you.

## Ideas and bugs

Open an [issue](https://github.com/anjomozda/macanux/issues/new/choose). For a bug, the output of
`sysinfo` and the line you typed are usually enough. Problems with security go somewhere else, see
[SECURITY.md](SECURITY.md).

## Pull requests

1. Ask first when it is something large. The [roadmap](ROADMAP.md) may already have a plan for it.
2. Fork the repository, and start a branch from `main`.
3. Read [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md). Most things are a single new file.
4. `npm run check` has to pass, and `npm run e2e` when you changed something people see.
5. One pull request, one change. Small ones get merged quickly.

New behaviour needs a test that would fail without it. New commands need examples, because examples
are tests here.

## What fits

- Things that make the terminal more useful, or the cat more like a cat.
- Things that work: completely, on a phone, in a pipe, without a network.
- Original work. Please do not bring graphics, sounds, texts or level designs from somewhere else.

## What does not fit

- New runtime dependencies. React is lonely, but it is fine.
- Accounts, tracking, advertising, or anything that sends data away.
- Features that only look like features.

## Behaviour

Be kind, be patient, assume good intentions. Cats may be rude. People may not.

By contributing you agree that your work is released under the [MIT license](LICENSE).
