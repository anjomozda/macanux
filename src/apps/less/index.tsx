import { useMemo, useRef, useState } from 'react';
import { stripAnsi } from '../../terminal/ansi.ts';
import { AnsiText } from '../../ui/terminal/Lines.tsx';
import { textOf } from '../form.ts';
import { Hints } from '../Hints.tsx';
import type { AppProps } from '../types.ts';
import { useKeys } from '../useKeys.ts';
import app from '../app.module.css';
import css from './Less.module.css';
import { findNext, splitMatches } from './search.ts';

/** Lines are drawn in blocks, and the browser skips the blocks nobody can see. */
const BLOCK = 100;

export default function Less({
  params: { title, text },
  active,
  close,
}: AppProps<{ title: string; text: string }>) {
  const lines = useMemo(() => text.replace(/\n$/, '').split('\n'), [text]);
  const plain = useMemo(() => lines.map(stripAnsi), [lines]);
  const page = useRef<HTMLDivElement>(null);
  const [asking, setAsking] = useState(false);
  const [query, setQuery] = useState('');
  const [found, setFound] = useState<number>();
  const [status, setStatus] = useState('');
  const [progress, setProgress] = useState('');

  const measure = (element: HTMLDivElement | null) => {
    if (!element) return;
    const room = element.scrollHeight - element.clientHeight;
    setProgress(room <= 1 ? 'all' : `${Math.round((element.scrollTop / room) * 100)}%`);
  };

  const scroll = (pages: number, rows = 0) => {
    const element = page.current!;
    const row = Number.parseFloat(getComputedStyle(element).lineHeight);
    element.scrollBy({ top: pages * (element.clientHeight - 2 * row) + rows * row });
  };

  const jump = (from: number, direction: 1 | -1, text = query) => {
    if (text === '') {
      setAsking(true);
      return;
    }
    const line = findNext(plain, text, from, direction);
    setStatus(line === undefined ? `"${text}" is not in here` : '');
    if (line === undefined) return;
    setFound(line);
    page.current!.querySelector(`[data-line="${line}"]`)?.scrollIntoView({ block: 'center' });
  };

  useKeys(active && !asking, (event) => {
    if (event.ctrlKey || event.altKey || event.metaKey) return false;
    const actions: Record<string, (() => void) | undefined> = {
      q: close,
      Escape: close,
      ' ': () => scroll(1),
      f: () => scroll(1),
      PageDown: () => scroll(1),
      b: () => scroll(-1),
      PageUp: () => scroll(-1),
      j: () => scroll(0, 1),
      ArrowDown: () => scroll(0, 1),
      Enter: () => scroll(0, 1),
      k: () => scroll(0, -1),
      ArrowUp: () => scroll(0, -1),
      g: () => page.current!.scrollTo({ top: 0 }),
      Home: () => page.current!.scrollTo({ top: 0 }),
      G: () => page.current!.scrollTo({ top: page.current!.scrollHeight }),
      End: () => page.current!.scrollTo({ top: page.current!.scrollHeight }),
      '/': () => setAsking(true),
      n: () => jump((found ?? -1) + 1, 1),
      N: () => jump((found ?? plain.length) - 1, -1),
    };
    // Buttons and links keep their own keys.
    if (event.target instanceof HTMLButtonElement && ['Enter', ' '].includes(event.key)) return;
    actions[event.key]?.();
    return event.key in actions;
  });

  const blocks = [];
  for (let start = 0; start < lines.length; start += BLOCK) {
    blocks.push(
      <div key={start} className={css.block}>
        {lines.slice(start, start + BLOCK).map((line, index) => {
          const number = start + index;
          const matches =
            query !== '' && plain[number]!.toLowerCase().includes(query.toLowerCase());
          return (
            <div key={number} data-line={number} className={css.line}>
              {matches ? (
                splitMatches(plain[number]!, query).map((piece, position) =>
                  piece.match ? (
                    <mark key={position} data-current={number === found}>
                      {piece.text}
                    </mark>
                  ) : (
                    piece.text
                  ),
                )
              ) : (
                <AnsiText text={line} />
              )}
              {line === '' && '\u200b'}
            </div>
          );
        })}
      </div>,
    );
  }

  return (
    <>
      <div className={app.title}>
        <h1>{title}</h1>
        <span>
          {lines.length} {lines.length === 1 ? 'line' : 'lines'} {progress}
        </span>
      </div>
      <div
        ref={(element) => {
          page.current = element;
          if (!element) return;
          element.focus({ preventScroll: true });
          measure(element);
        }}
        className={css.page}
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- it has to scroll with keys
        tabIndex={0}
        role="document"
        aria-label={title}
        onScroll={(event) => measure(event.currentTarget)}
      >
        {blocks}
      </div>
      {asking ? (
        <form
          className={css.search}
          onSubmit={(event) => {
            event.preventDefault();
            const next = textOf(event.currentTarget, 'query');
            setAsking(false);
            setQuery(next);
            page.current?.focus({ preventScroll: true });
            if (next !== '') jump(0, 1, next);
          }}
        >
          /
          <input
            name="query"
            aria-label="Search for"
            defaultValue={query}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            enterKeyHint="search"
            ref={(element) => element?.focus()}
            onKeyDown={(event) => {
              if (event.key !== 'Escape') return;
              setAsking(false);
              page.current?.focus({ preventScroll: true });
            }}
          />
        </form>
      ) : (
        <>
          {status && (
            <p className={css.status} role="status">
              {status}
            </p>
          )}
          <Hints
            hints={[
              { keys: 'q', label: 'close', run: close },
              { keys: 'space', label: 'page', run: () => scroll(1) },
              { keys: 'b', label: 'back', run: () => scroll(-1) },
              { keys: '/', label: 'search', run: () => setAsking(true) },
              { keys: 'n', label: 'next', run: () => jump((found ?? -1) + 1, 1) },
            ]}
          />
        </>
      )}
    </>
  );
}
