/** A few lines that can be rewritten in place: clocks, progress bars, animations. */
export interface LiveRegion {
  update(text: string): void;
  /** Leaves the last state on the screen as ordinary output. */
  done(): void;
}

/** The screen and keyboard a command talks to when a person started it. */
export interface Tty {
  readonly columns: number;
  readonly rows: number;
  /** Prints a question and reads one line. Null means the user answered with Ctrl+D. */
  ask(question: string, signal: AbortSignal): Promise<string | null>;
  live(): LiveRegion;
  /** Empties the screen. */
  clear(): void;
  /** Hands the whole screen to an app and waits until it is closed. */
  open(app: string, params: unknown, signal: AbortSignal): Promise<unknown>;
}
