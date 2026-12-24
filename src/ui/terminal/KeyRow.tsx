import type { Session } from '../../terminal/session.ts';
import { useStore } from '../machine.ts';
import { focusTerminal } from './focus.ts';
import css from './KeyRow.module.css';

interface Key {
  label: string;
  name: string;
  press(session: Session): void;
}

const insert = (text: string, name: string): Key => ({
  label: text,
  name,
  press: ({ editor }) => editor.insert(text),
});

const KEYS: readonly Key[] = [
  { label: 'tab', name: 'Tab, complete', press: ({ editor }) => editor.tab() },
  { label: '^C', name: '^C, stop', press: (session) => session.interrupt() },
  { label: '↑', name: 'Previous command', press: ({ editor }) => editor.history('older') },
  { label: '↓', name: 'Next command', press: ({ editor }) => editor.history('newer') },
  { label: '←', name: 'Left', press: ({ editor }) => editor.move('left') },
  { label: '→', name: 'Right', press: ({ editor }) => editor.move('right') },
  insert('/', 'Slash'),
  insert('-', 'Dash'),
  insert('|', 'Pipe'),
  insert('~', 'Home'),
];

const END: Key = {
  label: '^D',
  name: '^D, end of text',
  press: (session) => session.endOfFile(),
};

const ENTER: Key = { label: '↵', name: 'Enter', press: (session) => void session.submit() };

/** The keys that phones do not have. */
export function KeyRow({ session }: { session: Session }) {
  const { mode, app } = useStore(session.state);
  // Apps bring their own controls.
  if (app) return null;
  const keys = [...KEYS, ...(mode === 'reading' ? [END] : []), ENTER];
  return (
    <div className={css.row} role="toolbar" aria-label="Terminal keys">
      {keys.map((key) => (
        <button
          key={key.label}
          type="button"
          aria-label={key.name}
          // Touching a key must not close the keyboard.
          onPointerDown={(event) => event.preventDefault()}
          onClick={() => {
            key.press(session);
            if (key !== ENTER) focusTerminal();
          }}
        >
          {key.label}
        </button>
      ))}
    </div>
  );
}
