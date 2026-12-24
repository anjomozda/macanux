import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { FsError } from '../../filesystem/errors.ts';
import type { FileSystem } from '../../filesystem/vfs.ts';
import { humanSize, plural } from '../../core/text.ts';
import { isTouch } from '../../ui/terminal/focus.ts';
import { textOf } from '../form.ts';
import { Hints, type Hint } from '../Hints.tsx';
import type { AppProps } from '../types.ts';
import app from '../app.module.css';
import css from './Nano.module.css';

const INDENT = '  ';

const reasonOf = (error: unknown): string =>
  error instanceof FsError ? error.reason : 'something went wrong';

type Open = { text: string; isNew: boolean; note: string; readOnly: boolean };

function read(fs: FileSystem, file: string): Open {
  if (!fs.exists(file)) return { text: '', isNew: true, note: 'New file', readOnly: false };
  const text = fs.readText(file);
  // Saving a picture as text would destroy it.
  if (/[\u0000\ufffd]/.test(text)) {
    return { text, isNew: false, note: 'This is not text, so it stays as it is', readOnly: true };
  }
  const lines = text === '' ? 0 : text.replace(/\n$/, '').split('\n').length;
  return { text, isNew: false, note: `Read ${plural(lines, 'line')}`, readOnly: false };
}

/** A small text editor. The text field of the browser does the hard part. */
export default function Nano({
  params: { file, fs },
  active,
  close,
}: AppProps<{ file: string; fs: FileSystem }>) {
  const [opened] = useState(() => read(fs, file));
  const [text, setText] = useState(opened.text);
  const [saved, setSaved] = useState(opened.text);
  const [note, setNote] = useState(opened.note);
  const [mode, setMode] = useState<'edit' | 'leave' | 'find'>('edit');
  const [query, setQuery] = useState('');
  const [position, setPosition] = useState({ line: 1, column: 1 });
  const field = useRef<HTMLTextAreaElement>(null);
  const changed = text !== saved;

  useEffect(() => {
    if (active && mode === 'edit') field.current?.focus({ preventScroll: true });
  }, [active, mode]);

  const save = (): boolean => {
    if (opened.readOnly) {
      setNote('This file cannot be saved as text');
      return false;
    }
    // Text files end with a line break. Tools that read them line by line expect it.
    const content = text === '' || text.endsWith('\n') ? text : `${text}\n`;
    try {
      fs.writeFile(file, content);
    } catch (error) {
      setNote(`Not saved: ${reasonOf(error)}`);
      return false;
    }
    setText(content);
    setSaved(content);
    setNote(`Saved, ${humanSize(new TextEncoder().encode(content).length)}`);
    return true;
  };

  const leave = () => (changed ? setMode('leave') : close());

  const find = (wanted: string) => {
    const element = field.current!;
    setQuery(wanted);
    setMode('edit');
    if (wanted === '') return;
    const lower = text.toLowerCase();
    const from = element.selectionEnd;
    const next = lower.indexOf(wanted.toLowerCase(), from);
    const at = next === -1 ? lower.indexOf(wanted.toLowerCase()) : next;
    if (at === -1) {
      setNote(`"${wanted}" is not in here`);
      return;
    }
    setNote(next === -1 ? 'Continued from the top' : '');
    element.focus();
    element.setSelectionRange(at, at + wanted.length);
    // The browser does not scroll to a selection by itself.
    const row = Number.parseFloat(getComputedStyle(element).lineHeight);
    const line = text.slice(0, at).split('\n').length;
    element.scrollTop = Math.max(0, line * row - element.clientHeight / 2);
  };

  const track = () => {
    const { selectionStart, value } = field.current!;
    const before = value.slice(0, selectionStart).split('\n');
    setPosition({ line: before.length, column: before.at(-1)!.length + 1 });
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    const { selectionStart, selectionEnd } = event.currentTarget;
    const selected = selectionStart !== selectionEnd;
    const key = event.key.toLowerCase();
    const command = event.ctrlKey || event.metaKey;
    if (command && key === 's') save();
    else if (command && (key === 'f' || key === 'w')) setMode('find');
    else if (command && key === 'g') find(query);
    else if (event.ctrlKey && key === 'x' && !selected) leave();
    // Ctrl+C copies. It must not throw away what was written.
    else if (event.ctrlKey && key === 'c') event.stopPropagation();
    else if (key === 'escape') leave();
    else if (key === 'tab' && !command && !event.altKey && !event.shiftKey) {
      event.currentTarget.setRangeText(INDENT, selectionStart, selectionEnd, 'end');
      setText(event.currentTarget.value);
    } else return;
    if (key !== 'c') event.preventDefault();
  };

  const hints: Hint[] =
    mode === 'leave'
      ? [
          { keys: 'y', label: 'save and close', run: () => (save() ? close() : setMode('edit')) },
          { keys: 'n', label: 'throw away', run: close },
          { keys: 'esc', label: 'keep writing', run: () => setMode('edit') },
        ]
      : [
          { keys: '^S', label: 'save', run: () => void save() },
          { keys: '^X', label: 'close', run: leave },
          { keys: '^F', label: 'find', run: () => setMode('find') },
          ...(isTouch()
            ? [
                {
                  keys: 'tab',
                  label: '',
                  run: () => {
                    const element = field.current!;
                    element.setRangeText(
                      INDENT,
                      element.selectionStart,
                      element.selectionEnd,
                      'end',
                    );
                    setText(element.value);
                  },
                },
              ]
            : []),
        ];

  return (
    <>
      <div className={app.title}>
        <h1>
          {file}
          {opened.isNew && saved === '' && ' (new)'}
        </h1>
        <span>{changed ? 'modified' : opened.readOnly ? 'read-only' : ''}</span>
      </div>
      <textarea
        ref={field}
        className={css.text}
        aria-label={`Text of ${file}`}
        value={text}
        readOnly={opened.readOnly || mode === 'leave'}
        wrap="soft"
        autoCapitalize="none"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        onChange={(event) => {
          setText(event.target.value);
          setNote('');
        }}
        onSelect={track}
        onKeyDown={onKeyDown}
      />
      {mode === 'find' && <Find query={query} onFind={find} onCancel={() => setMode('edit')} />}
      {mode === 'leave' && <Leave name={file} hints={hints} active={active} />}
      {mode === 'edit' && (
        <p className={css.status}>
          <span role="status">{note}</span>
          <span>
            line {position.line}, column {position.column}
          </span>
        </p>
      )}
      <Hints hints={hints} />
    </>
  );
}

function Find({
  query,
  onFind,
  onCancel,
}: {
  query: string;
  onFind: (query: string) => void;
  onCancel: () => void;
}) {
  return (
    <form
      className={css.find}
      onSubmit={(event) => {
        event.preventDefault();
        onFind(textOf(event.currentTarget, 'query'));
      }}
    >
      <label htmlFor="nano-find">Find:</label>
      <input
        id="nano-find"
        name="query"
        defaultValue={query}
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        enterKeyHint="search"
        ref={(element) => element?.focus()}
        onKeyDown={(event) => {
          if (event.key !== 'Escape') return;
          event.preventDefault();
          onCancel();
        }}
      />
    </form>
  );
}

function Leave({ name, hints, active }: { name: string; hints: readonly Hint[]; active: boolean }) {
  useEffect(() => {
    if (!active) return;
    const press = (event: globalThis.KeyboardEvent) => {
      const key = event.key === 'Escape' ? 'esc' : event.key.toLowerCase();
      const hint = hints.find(({ keys }) => keys === key);
      if (!hint) return;
      event.preventDefault();
      hint.run();
    };
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  }, [active, hints]);
  return (
    <p className={css.question} role="alert">
      Save the changes in {name}?
    </p>
  );
}
