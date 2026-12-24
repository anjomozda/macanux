import { createStore, type Store } from '../core/store.ts';
import type { System } from '../core/system.ts';
import { ansi } from './ansi.ts';
import type { Scheduler } from './screen.ts';
import { Session } from './session.ts';

export interface SessionsState {
  open: readonly Session[];
  active: Session | undefined;
}

export const MAX_TABS = 9;

/** All terminal tabs. Macan talks in the one that is being looked at. */
export class Sessions {
  readonly state: Store<SessionsState> = createStore<SessionsState>({
    open: [],
    active: undefined,
  });
  readonly #system: System;
  readonly #schedule: Scheduler | undefined;
  #nextId = 1;

  constructor(system: System, options: { schedule?: Scheduler } = {}) {
    this.#system = system;
    this.#schedule = options.schedule;
    system.events.on('say', ({ text }) => {
      this.active?.notice(`${ansi.bright('macan>')} ${text}`, 'macan');
    });
    system.events.on('reboot', () => this.closeAll());
    system.events.on('shutdown', () => this.active?.dispose());
  }

  get active(): Session | undefined {
    return this.state.get().active;
  }

  /** Opens a tab. Returns undefined when there are enough of them. */
  open(greeting = ''): Session | undefined {
    const { open } = this.state.get();
    if (open.length >= MAX_TABS) return undefined;
    const session = new Session(this.#system, this.#nextId++, {
      onExit: (ended) => this.close(ended),
      ...(this.#schedule ? { schedule: this.#schedule } : {}),
    });
    this.state.set({ open: [...open, session], active: session });
    void session.start(greeting);
    return session;
  }

  /** Closes a tab. Closing the last one switches the machine off. */
  close(session: Session): void {
    const { open, active } = this.state.get();
    const index = open.indexOf(session);
    if (index === -1) return;
    if (open.length === 1) {
      void this.#system.shutdown();
      return;
    }
    session.dispose();
    const rest = open.filter((other) => other !== session);
    this.state.set({
      open: rest,
      active: active === session ? rest[Math.max(0, index - 1)] : active,
    });
  }

  activate(session: Session): void {
    this.state.set((state) => ({ ...state, active: session }));
  }

  /** Alt+1 to Alt+9. */
  activateAt(index: number): void {
    const session = this.state.get().open[index];
    if (session) this.activate(session);
  }

  closeAll(): void {
    const { open } = this.state.get();
    this.state.set({ open: [], active: undefined });
    for (const session of open) session.dispose();
  }
}
