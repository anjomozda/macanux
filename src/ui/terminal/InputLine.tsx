import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  type CSSProperties,
  type KeyboardEvent,
} from 'react';
import { stripAnsi } from '../../terminal/ansi.ts';
import type { Session, SessionState } from '../../terminal/session.ts';
import { useMachine, useStore } from '../machine.ts';
import { AnsiText } from './Lines.tsx';
import css from './InputLine.module.css';

const LABELS: Record<SessionState['mode'], string> = {
  prompt: 'Command line',
  reading: 'Text for the running command',
  running: 'A command is running. Ctrl+C stops it',
};

const MANY = 60;

/**
 * The line that is being typed. What can be seen is drawn below a transparent text field with
 * the same metrics, so that selecting, dictation and the magnifier of a phone work as they do
 * everywhere else. The field never goes away, or phones would close their keyboard with it.
 */
export function InputLine({
  session,
  mode,
  prompt,
  secret,
  onKeyDown,
  onInput,
}: {
  session: Session;
  mode: SessionState['mode'];
  prompt: string;
  /** Draws nothing of what is typed. */
  secret: boolean;
  onKeyDown: (event: KeyboardEvent<HTMLTextAreaElement>) => void;
  onInput: () => void;
}) {
  const field = useRef<HTMLTextAreaElement>(null);
  const { editor } = session;
  const { system } = useMachine();
  const { cursor: shape } = useStore(system.settings);
  const { text, cursor, completion, search } = useStore(editor.state);
  const label = search ? '(search) ' : prompt;
  const indent = useMemo(() => stripAnsi(label).split('\n').at(-1)!.length, [label]);

  // The field follows the editor, but only when they disagree. Otherwise phones lose their place.
  useLayoutEffect(() => {
    const element = field.current!;
    if (element.value !== text) element.value = text;
    const { selectionStart, selectionEnd } = element;
    if (document.activeElement !== element || selectionStart !== selectionEnd) return;
    if (selectionStart !== cursor) element.setSelectionRange(cursor, cursor);
  }, [text, cursor]);

  useEffect(() => {
    const element = field.current!;
    // Android reports most keys as "Unidentified", but it does say when a line should end.
    const beforeInput = (event: InputEvent) => {
      if (event.inputType !== 'insertLineBreak') return;
      event.preventDefault();
      void session.submit();
    };
    const input = () => {
      editor.input(element.value, element.selectionStart);
      onInput();
    };
    const moved = () => {
      const { selectionStart, selectionEnd, value } = element;
      const known = editor.state.get();
      if (selectionStart !== selectionEnd || value !== known.text) return;
      if (selectionStart !== known.cursor) editor.place(selectionStart);
    };
    element.addEventListener('beforeinput', beforeInput);
    element.addEventListener('input', input);
    document.addEventListener('selectionchange', moved);
    return () => {
      element.removeEventListener('beforeinput', beforeInput);
      element.removeEventListener('input', input);
      document.removeEventListener('selectionchange', moved);
    };
  }, [session, editor, onInput]);

  const visible = mode !== 'running';
  const shown = secret ? '' : text;
  const at = secret ? 0 : cursor;
  const under = shown[at];
  return (
    <div className={css.wrapper} data-mode={mode}>
      <div className={css.line}>
        {visible && (
          <span aria-hidden="true">
            <AnsiText text={label} />
            {shown.slice(0, at)}
            {/* The key restarts the blinking, so the cursor never hides while you type. */}
            <span key={`${cursor}:${text.length}`} className={css.cursor} data-shape={shape}>
              {under === undefined || under === '\n' ? ' ' : under}
            </span>
            {under === '\n' && '\n'}
            {shown.slice(at + 1)}
            <span className={css.suggestion}>{editor.suggestion}</span>
          </span>
        )}
        <textarea
          key="field"
          ref={field}
          data-field=""
          className={css.field}
          style={{ '--indent': indent } as CSSProperties}
          aria-label={LABELS[mode]}
          rows={1}
          autoCapitalize="none"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="go"
          onKeyDown={onKeyDown}
        />
      </div>
      {visible && search && (
        <div className={css.match}>
          {search.match ?? (text === '' ? 'type to search your history' : 'no match')}
        </div>
      )}
      {visible && completion && (
        <ul className={css.candidates} aria-label="Completions">
          {completion.candidates.slice(0, MANY).map((candidate) => (
            <li key={candidate.value}>
              <button
                type="button"
                tabIndex={-1}
                title={candidate.summary}
                onPointerDown={(event) => event.preventDefault()}
                onClick={() => editor.choose(candidate)}
              >
                {candidate.label}
              </button>
            </li>
          ))}
          {completion.candidates.length > MANY && (
            <li>and {completion.candidates.length - MANY} more</li>
          )}
        </ul>
      )}
    </div>
  );
}
