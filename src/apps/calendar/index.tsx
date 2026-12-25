import { useEffect, useMemo, useRef, useState } from 'react';
import { clockOf, DAYS, isoWeek, MONTHS } from '../../core/dates.ts';
import { plural } from '../../core/text.ts';
import type { Task } from '../../core/todo.ts';
import { HOME } from '../../filesystem/path.ts';
import { useMachine, useStore } from '../../ui/machine.ts';
import { Hints } from '../Hints.tsx';
import type { AppProps } from '../types.ts';
import { useKeys } from '../useKeys.ts';
import app from '../app.module.css';
import css from './Calendar.module.css';
import {
  addMonths,
  dayOf,
  distance,
  isoOf,
  monthGrid,
  partsOf,
  tasksByDay,
  weekOf,
  weekStartOf,
  within,
} from './days.ts';

const TASKS = `${HOME}/todo.txt`;

type View = 'month' | 'week' | 'day';

const days = (count: number) => (day: number) => within(day + count);
const months = (count: number) => (day: number) => addMonths(day, count);

/** What the arrows on the screen do: a small step, and a large one. */
const STEPS = {
  month: { small: ['month', months], large: ['year', (n: number) => months(n * 12)] },
  week: { small: ['week', (n: number) => days(n * 7)], large: ['month', months] },
  day: { small: ['day', days], large: ['week', (n: number) => days(n * 7)] },
} as const;

/** The arrow keys: right and left, down and up. */
const ARROWS = { month: [1, 7], week: [7, 1], day: [1, 1] } as const;

const nameOf = (day: number): string => {
  const { year, month, day: date, weekday } = partsOf(day);
  return `${DAYS[weekday]!}, ${date} ${MONTHS[month]!} ${year}`;
};

export default function Calendar({ params, active, close }: AppProps<{ date?: string }>) {
  const { system } = useMachine();
  const { weekStart } = useStore(system.settings);
  const start = weekStartOf(weekStart, system.host.language);
  const clock = clockOf(system.now());
  const today = dayOf(clock.year, clock.month, clock.day);
  const [day, setDay] = useState(() => {
    const [year, month, date] = params.date?.split('-').map(Number) ?? [];
    return year && month && date ? dayOf(year, month - 1, date) : today;
  });
  const [view, setView] = useState<View>('month');
  /** Where Escape leads to from a day. */
  const [from, setFrom] = useState<View>('month');
  // Somebody may have changed the list in another tab.
  const tasks = useMemo(
    () => tasksByDay(active && system.fs.exists(TASKS) ? system.fs.readText(TASKS) : ''),
    [active, system],
  );

  const page = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (active) page.current?.querySelector<HTMLElement>('[data-selected]')?.focus();
  }, [active, day, view]);

  const show = (next: View) => {
    if (next === 'day' && view !== 'day') setFrom(view);
    setView(next);
  };
  const open = (next: number) => {
    setDay(next);
    show('day');
  };
  const back = () => (view === 'day' ? setView(from) : close());
  const move = (size: 'small' | 'large', direction: 1 | -1) =>
    setDay(STEPS[view][size][1](direction));

  useKeys(active, (event) => {
    if (event.ctrlKey || event.altKey || event.metaKey) return false;
    const [across, down] = ARROWS[view];
    const size = event.shiftKey ? 'large' : 'small';
    const week = weekOf(day, start);
    const actions: Record<string, (() => void) | undefined> = {
      arrowleft: () => setDay(days(-across)),
      arrowright: () => setDay(days(across)),
      arrowup: () => setDay(days(-down)),
      arrowdown: () => setDay(days(down)),
      home: () => setDay(within(week[0]!)),
      end: () => setDay(within(week[6]!)),
      pageup: () => move(size, -1),
      pagedown: () => move(size, 1),
      t: () => setDay(today),
      m: () => show('month'),
      w: () => show('week'),
      d: () => show('day'),
      q: close,
      escape: back,
      // A button that has the focus is pressed by the browser.
      ...(event.target instanceof HTMLButtonElement ? {} : { enter: () => show('day') }),
    };
    const action = actions[event.key.toLowerCase()];
    action?.();
    return action !== undefined;
  });

  const { year, month, day: date } = partsOf(day);
  const title = `${view === 'day' ? `${date} ` : ''}${MONTHS[month]!} ${year}`;
  const step = (size: 'small' | 'large', direction: 1 | -1, sign: string) => (
    <button
      type="button"
      aria-label={`${direction === 1 ? 'Next' : 'Previous'} ${STEPS[view][size][0]}`}
      onPointerDown={(event) => event.preventDefault()}
      onClick={() => move(size, direction)}
    >
      {sign}
    </button>
  );
  const cell = { day, today, month, tasks, open };

  return (
    <>
      <div className={app.title}>
        <h1>Calendar</h1>
        <span>
          week {isoWeek(year, month, date)}, {distance(day, today)}
        </span>
      </div>
      <div className={css.head}>
        {step('large', -1, '<<')}
        {step('small', -1, '<')}
        <h2 aria-live="polite">{title}</h2>
        {step('small', 1, '>')}
        {step('large', 1, '>>')}
      </div>
      <div ref={page} className={css.page} data-view={view}>
        {view === 'month' && <Month {...cell} title={title} start={start} />}
        {view === 'week' && <Week {...cell} start={start} />}
        {view === 'day' && <Day day={day} today={today} tasks={tasks.get(day) ?? []} />}
      </div>
      <Hints
        hints={[
          { keys: 'esc', label: 'close', run: back },
          { keys: 'm', label: 'month', run: () => show('month') },
          { keys: 'w', label: 'week', run: () => show('week') },
          { keys: 'd', label: 'day', run: () => show('day') },
          { keys: 't', label: 'today', run: () => setDay(today) },
        ]}
      />
    </>
  );
}

interface CellProps {
  /** The one that is selected. */
  day: number;
  today: number;
  month: number;
  tasks: ReadonlyMap<number, Task[]>;
  open: (day: number) => void;
}

/** One day in a month or in a week. Only the selected one can be reached with Tab. */
function useCell({ day: selected, today, month, tasks, open }: CellProps) {
  return (day: number) => {
    const due = tasks.get(day) ?? [];
    const notes = [day === today && 'today', due.length > 0 && `${plural(due.length, 'task')} due`];
    return {
      due,
      parts: partsOf(day),
      button: {
        type: 'button',
        className: css.cell,
        tabIndex: day === selected ? 0 : -1,
        'aria-label': [nameOf(day), ...notes].filter(Boolean).join(', '),
        'data-selected': day === selected ? '' : undefined,
        'data-today': day === today ? '' : undefined,
        'data-other': partsOf(day).month === month ? undefined : '',
        disabled: within(day) !== day,
        onClick: () => open(day),
      } as const,
    };
  };
}

function Month({ title, start, ...props }: CellProps & { title: string; start: number }) {
  const cell = useCell(props);
  const grid = monthGrid(props.day, start);
  return (
    <div role="grid" aria-label={title} className={css.month}>
      <div role="row" className={css.names}>
        {grid.slice(0, 7).map((day) => {
          const name = DAYS[partsOf(day).weekday]!;
          return (
            <span key={name} role="columnheader" aria-label={name}>
              {name.slice(0, 3)}
            </span>
          );
        })}
      </div>
      {[0, 1, 2, 3, 4, 5].map((week) => (
        <div key={week} role="row" className={css.row}>
          {grid.slice(week * 7, week * 7 + 7).map((day) => {
            const { due, parts, button } = cell(day);
            return (
              <div key={day} role="gridcell" aria-selected={day === props.day}>
                <button {...button}>
                  <b>{parts.day}</b>
                  {due.length > 0 && <i>●</i>}
                  {due.slice(0, 3).map(({ text }, i) => (
                    <span key={i}>{text}</span>
                  ))}
                </button>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

function Week({ start, ...props }: CellProps & { start: number }) {
  const cell = useCell(props);
  return (
    <ul className={css.week}>
      {weekOf(props.day, start).map((day) => {
        const { due, parts, button } = cell(day);
        return (
          <li key={day}>
            <button {...button}>
              <span>{DAYS[parts.weekday]!.slice(0, 3)}</span>
              <b>{parts.day}</b>
              <span>{due.map(({ text }) => text).join(', ')}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function Day({ day, today, tasks }: { day: number; today: number; tasks: readonly Task[] }) {
  const { year, weekday } = partsOf(day);
  const number = day - dayOf(year, 0, 0);
  const left = dayOf(year, 11, 31) - day;
  return (
    <section
      className={css.day}
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- it may have to scroll
      tabIndex={0}
      aria-label={nameOf(day)}
      data-selected=""
    >
      <p className={css.big}>{DAYS[weekday]}</p>
      <p>
        {day === today ? 'This is today. ' : ''}Day {number} of {number + left}.{' '}
        {left === 0 ? 'The last one.' : `${plural(left, 'day')} to go.`}
      </p>
      {tasks.length > 0 ? (
        <ul>
          {tasks.map(({ priority, text }, i) => (
            <li key={i}>
              {priority && <b>({priority}) </b>}
              {text}
            </li>
          ))}
        </ul>
      ) : (
        <>
          <p>Nothing is due. A good day to sleep through.</p>
          <p className={css.help}>To change that: todo call the vet due:{isoOf(day)}</p>
        </>
      )}
    </section>
  );
}
