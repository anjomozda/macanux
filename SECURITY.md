# Security

## Reporting a problem

Please do not open a public issue. Use
[a private report](https://github.com/anjomozda/macanux/security/advisories/new) instead, and
describe what somebody could do with it and how to reproduce it.

Only the newest version is supported. It is the one on [macanux.web.app](https://macanux.web.app).

## What Macanux does with your data

Everything stays in your browser. There is no server that could receive it, and the Content Security
Policy does not allow connections to anybody else. Files from your computer are only read when you
pick them for `upload` or `restore`.

The disk of Macanux is not encrypted. Everybody who can use your browser profile can read it, so do
not keep passwords there. The permissions on it are part of the game, not protection.

## What counts

- Text or a file that makes the page run code
- A way around the Content Security Policy
- A backup file that does more than restore files
- A way for a finished task to change workflows, or to reach a token
- Losing files without having deleted them

Becoming root is not a vulnerability. It is part of the story.
