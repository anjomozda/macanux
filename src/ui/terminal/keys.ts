import type { Session } from '../../terminal/session.ts';
import type { Sessions } from '../../terminal/sessions.ts';

export interface KeyPress {
  key: string;
  code: string;
  ctrlKey: boolean;
  altKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
}

type Action = () => void;
type SessionAction = (session: Session) => void;

const CONTROL: Record<string, SessionAction | undefined> = {
  a: ({ editor }) => editor.move('start'),
  c: (session) => session.interrupt(),
  d: (session) => session.endOfFile(),
  e: ({ editor }) => editor.move('end'),
  g: ({ editor }) => editor.dismiss(),
  k: ({ editor }) => editor.erase('to-end'),
  l: (session) => session.wipe(),
  n: ({ editor }) => editor.history('newer'),
  p: ({ editor }) => editor.history('older'),
  r: ({ editor }) => editor.search(),
  u: ({ editor }) => editor.erase('to-start'),
  w: ({ editor }) => editor.erase('word'),
  y: ({ editor }) => editor.yank(),
  arrowleft: ({ editor }) => editor.move('word-left'),
  arrowright: ({ editor }) => editor.move('word-right'),
};

const PLAIN: Record<string, SessionAction | undefined> = {
  Enter: (session) => void session.submit(),
  ArrowUp: ({ editor }) => editor.history('older'),
  ArrowDown: ({ editor }) => editor.history('newer'),
  Escape: ({ editor }) => editor.dismiss(),
  Tab: ({ editor }) => editor.tab(),
};

/** Browsers keep Ctrl+T, Ctrl+W and Ctrl+1 for themselves, so tabs live on Alt. */
export function tabAction(press: KeyPress, sessions: Sessions): Action | undefined {
  if (!press.altKey || press.ctrlKey || press.metaKey) return undefined;
  // The position of the key counts. With Alt, many layouts type something else.
  const digit = /^Digit([1-9])$/.exec(press.code)?.[1];
  if (digit) return () => sessions.activateAt(Number(digit) - 1);
  if (press.code === 'KeyT') return () => void sessions.open();
  if (press.code === 'KeyW') return () => sessions.active && sessions.close(sessions.active);
  return undefined;
}

/** What a key means on the command line, or undefined when the browser should handle it. */
export function actionFor(press: KeyPress, session: Session): Action | undefined {
  const { key, code, ctrlKey, altKey, metaKey, shiftKey } = press;
  const { editor } = session;
  if (metaKey) return undefined;
  if (altKey) {
    // AltGr arrives as Ctrl+Alt and types characters such as | and ~.
    if (ctrlKey) return undefined;
    if (code === 'KeyB') return () => editor.move('word-left');
    if (code === 'KeyF') return () => editor.move('word-right');
    if (key === 'Backspace') return () => editor.erase('word');
    return undefined;
  }
  if (ctrlKey) {
    const action = shiftKey ? undefined : CONTROL[key.toLowerCase()];
    return action && (() => action(session));
  }

  const { text, cursor, search } = editor.state.get();
  const sideways = ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(key);
  if (search && sideways) return () => editor.accept();
  // At the end of the line, these take the grey suggestion.
  if (!shiftKey && cursor === text.length && (key === 'ArrowRight' || key === 'End')) {
    return () => editor.move('end');
  }
  if (shiftKey && key !== 'Enter') return undefined;
  const action = PLAIN[key];
  return action && (() => action(session));
}
