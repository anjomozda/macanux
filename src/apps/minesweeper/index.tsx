import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react';
import { plural } from '../../core/text.ts';
import { HEAD, HEAD_BLINK } from '../../games/art.ts';
import {
  LONGEST,
  mark,
  newField,
  press,
  scoreOf,
  SIZES,
  type Field,
} from '../../games/minesweeper/board.ts';
import { around, catsAround } from '../../games/minesweeper/ground.ts';
import definition from '../../games/minesweeper/index.ts';
import { useMachine, useMediaQuery } from '../../ui/machine.ts';
import { Hints } from '../Hints.tsx';
import type { AppProps } from '../types.ts';
import { useKeys } from '../useKeys.ts';
import app from '../app.module.css';
import css from './Minesweeper.module.css';
import { FLAG, Picture } from './Picture.tsx';

/** Longer than a tap, shorter than the menu of the browser. */
const HOLD = 400;
/** A finger is never quite still. */
const TREMBLE = 10;

const clock = (seconds: number): string =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

const isOver = ({ state }: Field): boolean => state === 'won' || state === 'lost';

const middleOf = ({ size: { columns, rows } }: Field): number =>
  Math.floor(rows / 2) * columns + Math.floor(columns / 2);

const greeting = ({ size }: Field): string =>
  `${size.cats} cats are asleep in here. Do not wake them.`;

/** What a field looks like to somebody who listens. */
function describe(field: Field, cell: number): string {
  if (cell === field.awake) return 'a cat, awake';
  if (field.marks.has(cell)) {
    return field.state === 'lost' && !field.cats.has(cell)
      ? 'marked, but nobody is here'
      : 'marked';
  }
  if (field.opened.has(cell)) {
    const count = catsAround(field, cell);
    return count === 0 ? 'nobody around' : `${plural(count, 'cat')} around`;
  }
  return field.state === 'lost' && field.cats.has(cell) ? 'a cat, asleep' : 'closed';
}

/** What has just happened. */
function report(before: Field, after: Field, cell: number): string {
  const count = catsAround(after, cell);
  if (after === before) {
    const closed = around(after.size, cell).some(
      (other) => !after.opened.has(other) && !after.marks.has(other),
    );
    if (!after.opened.has(cell)) return 'This one is marked.';
    return closed ? `First mark ${plural(count, 'cat')} around it.` : 'All done around here.';
  }
  const opened = after.opened.size - before.opened.size;
  if (opened > 1) return `${count === 0 ? 'Nobody around. ' : ''}${opened} fields opened.`;
  return count === 0 ? 'Nobody around.' : `${plural(count, 'cat')} around.`;
}

export default function Minesweeper({ params, active, close }: AppProps<{ level: number }>) {
  const { system } = useMachine();
  const [level, setLevel] = useState(params.level);
  const [field, setField] = useState(() => newField(SIZES[params.level]!));
  const [at, setAt] = useState(() => middleOf(field));
  const [seconds, setSeconds] = useState(0);
  const [message, setMessage] = useState(() => greeting(field));
  /** Taps mark instead of opening, for those who cannot hold a finger still. */
  const [marking, setMarking] = useState(false);
  const over = isOver(field);

  const spare = `game.${definition.id}.spare.${definition.levels[level]!}`;
  const best = system.stats.get(spare) > 0 ? LONGEST - system.stats.get(spare) : undefined;

  const playing = field.state === 'playing' && active;
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      if (!document.hidden) setSeconds((now) => now + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [playing]);

  // On a phone the rows of a wide board become columns.
  const tall = useMediaQuery('(orientation: portrait)');
  const { columns, rows } = field.size;
  const [across, down] = tall ? [rows, columns] : [columns, rows];
  const cellAt = (x: number, y: number) => (tall ? x * columns + y : y * columns + x);
  const [x, y] = [at % columns, Math.floor(at / columns)];
  const [column, row] = tall ? [y, x] : [x, y];

  const grid = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (active) grid.current?.querySelector<HTMLElement>('[data-selected]')?.focus();
  }, [active, at, field.size, tall]);

  const begin = (next: number) => {
    const fresh = newField(SIZES[next]!);
    setLevel(next);
    setField(fresh);
    setAt(middleOf(fresh));
    setSeconds(0);
    setMessage(greeting(fresh));
  };

  const finish = (last: Field) => {
    const { stats, events } = system;
    const before = stats.get(`game.${definition.id}.best`);
    const score = scoreOf(last, level, seconds);
    if (last.state === 'won') {
      const first = LONGEST - seconds > stats.get(spare);
      stats.raise(spare, LONGEST - seconds);
      setMessage(`Nobody woke up. ${clock(seconds)}${first ? ', your best time' : ''}.`);
    } else {
      setMessage('Somebody woke up. He is looking at you.');
    }
    events.emit('game', { id: definition.id, score, record: before > 0 && score > before });
  };

  const toggle = (cell: number) => {
    setAt(cell);
    const next = mark(field, cell);
    if (next === field) return;
    setField(next);
    const left = next.size.cats - next.marks.size;
    setMessage(next.marks.has(cell) ? `Marked. ${left} left.` : 'Not marked any more.');
  };

  const open = (cell: number) => {
    setAt(cell);
    if (over) return;
    if (marking && !field.opened.has(cell)) {
      toggle(cell);
      return;
    }
    const next = press(field, cell, system.rng);
    setField(next);
    if (isOver(next)) finish(next);
    else setMessage(report(field, next, cell));
  };

  const switchMarking = () => {
    setMarking(!marking);
    setMessage(marking ? 'A tap opens a field.' : 'A tap marks a cat now.');
  };

  useKeys(active, (event) => {
    if (event.ctrlKey || event.altKey || event.metaKey) return false;
    const go = (toX: number, toY: number) => () =>
      setAt(cellAt(Math.min(across - 1, Math.max(0, toX)), Math.min(down - 1, Math.max(0, toY))));
    const actions: Record<string, (() => void) | undefined> = {
      arrowleft: go(column - 1, row),
      arrowright: go(column + 1, row),
      arrowup: go(column, row - 1),
      arrowdown: go(column, row + 1),
      home: go(0, row),
      end: go(across - 1, row),
      f: () => toggle(at),
      n: () => begin(level),
      q: close,
      escape: close,
    };
    const action = actions[event.key.toLowerCase()];
    action?.();
    return action !== undefined;
  });

  const hold = useHold(toggle);

  return (
    <>
      <div className={app.title}>
        <h1>{definition.title}</h1>
        {best !== undefined && <span>best {clock(best)}</span>}
      </div>
      <div className={css.table}>
        <div className={css.side}>
          <div className={css.bar}>
            <span>{plural(field.size.cats - field.marks.size, 'cat')}</span>
            <div className={css.levels} role="radiogroup" aria-label="Level">
              {definition.levels.map((name, index) => (
                <button
                  key={name}
                  type="button"
                  role="radio"
                  aria-checked={index === level}
                  onClick={() => begin(index)}
                >
                  {name}
                </button>
              ))}
            </div>
            <span>{clock(seconds)}</span>
          </div>
          <div className={css.news}>
            <p role="status">{message}</p>
            {over && (
              <button type="button" data-again="" onClick={() => begin(level)}>
                Again
              </button>
            )}
          </div>
        </div>
        <div className={css.stage}>
          <div
            ref={grid}
            role="grid"
            aria-label={`${definition.title}, ${across} by ${down}`}
            className={css.grid}
            style={{ '--across': across, '--down': down } as object}
            data-over={over ? '' : undefined}
            {...hold}
          >
            {Array.from({ length: down }, (_, rowIndex) => (
              <div key={rowIndex} role="row" className={css.row}>
                {Array.from({ length: across }, (_, columnIndex) => {
                  const cell = cellAt(columnIndex, rowIndex);
                  return (
                    <div key={cell} role="gridcell" aria-selected={cell === at}>
                      <button
                        type="button"
                        tabIndex={cell === at ? 0 : -1}
                        aria-label={`Row ${rowIndex + 1}, column ${columnIndex + 1}: ${describe(field, cell)}`}
                        data-cell={cell}
                        data-selected={cell === at ? '' : undefined}
                        data-open={field.opened.has(cell) ? '' : undefined}
                        data-awake={cell === field.awake ? '' : undefined}
                        onClick={() => open(cell)}
                      >
                        <Inside field={field} cell={cell} />
                      </button>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
      <Hints
        hints={[
          { keys: 'esc', label: 'leave', run: close },
          { keys: 'f', label: marking ? 'open' : 'mark', run: switchMarking },
          { keys: 'n', label: 'new round', run: () => begin(level) },
        ]}
      />
    </>
  );
}

function Inside({ field, cell }: { field: Field; cell: number }) {
  const { cats, marks, opened, state, awake } = field;
  if (cell === awake) return <Picture art={HEAD} />;
  if (marks.has(cell)) {
    return state === 'lost' && !cats.has(cell) ? <b data-wrong="">×</b> : <Picture art={FLAG} />;
  }
  if (opened.has(cell)) {
    const count = catsAround(field, cell);
    return count === 0 ? null : <b data-count={count}>{count}</b>;
  }
  return state === 'lost' && cats.has(cell) ? <Picture art={HEAD_BLINK} /> : null;
}

/** A long press or the right button. The click that a browser adds to a long press is ignored. */
function useHold(onHold: (cell: number) => void) {
  const finger = useRef<{ timer: ReturnType<typeof setTimeout>; x: number; y: number }>(undefined);
  const held = useRef(false);
  const cellOf = ({ target }: { target: EventTarget }): number | undefined => {
    const cell = (target as Element).closest<HTMLElement>('[data-cell]')?.dataset['cell'];
    return cell === undefined ? undefined : Number(cell);
  };
  const letGo = () => {
    clearTimeout(finger.current?.timer);
    finger.current = undefined;
  };
  useEffect(() => letGo, []);

  return {
    onPointerDown(event: PointerEvent) {
      letGo();
      held.current = false;
      const cell = cellOf(event);
      if (event.pointerType === 'mouse' || cell === undefined) return;
      const timer = setTimeout(() => {
        held.current = true;
        letGo();
        navigator.vibrate?.(20);
        onHold(cell);
      }, HOLD);
      finger.current = { timer, x: event.clientX, y: event.clientY };
    },
    onPointerMove({ clientX, clientY }: PointerEvent) {
      if (!finger.current) return;
      const { x, y } = finger.current;
      if (Math.hypot(clientX - x, clientY - y) > TREMBLE) letGo();
    },
    onPointerUp: letGo,
    onPointerCancel: letGo,
    onContextMenu(event: MouseEvent) {
      event.preventDefault();
      const cell = cellOf(event);
      if (held.current || cell === undefined) return;
      // Some phones open their menu sooner than we count.
      held.current = finger.current !== undefined;
      letGo();
      onHold(cell);
    },
    onClickCapture(event: MouseEvent) {
      if (!held.current) return;
      held.current = false;
      event.stopPropagation();
    },
  };
}
