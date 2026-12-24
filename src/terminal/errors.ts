/** The command line itself makes no sense: an open quote, a pipe to nowhere. */
export class ShellSyntaxError extends Error {
  override name = 'ShellSyntaxError';
}

/** A command was called the wrong way. Printed together with a hint to read the manual. */
export class UsageError extends Error {
  override name = 'UsageError';
}

/** The reader of a pipe has left. The writer stops quietly, like SIGPIPE. */
export class PipeClosed extends Error {
  override name = 'PipeClosed';
  constructor() {
    super('Broken pipe');
  }
}

/** Ctrl+C. */
export class Interrupted extends Error {
  override name = 'Interrupted';
  constructor() {
    super('Interrupted');
  }
}

/** Thrown by `exit` to leave the current shell with a status. */
export class ShellExit extends Error {
  override name = 'ShellExit';
  readonly status: number;
  constructor(status: number) {
    super(`exit ${status}`);
    this.status = status;
  }
}
