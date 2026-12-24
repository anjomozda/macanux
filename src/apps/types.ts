import type { Session } from '../terminal/session.ts';

export interface AppProps<P> {
  /** What the command handed over when it opened the app. */
  params: P;
  session: Session;
  /** False while another tab is in front. The app stays open, but should not take keys. */
  active: boolean;
  /** Returns to the prompt. */
  close: () => void;
}
