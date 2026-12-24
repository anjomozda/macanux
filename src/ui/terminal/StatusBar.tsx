import { useEffect, useState } from 'react';
import { formatDate } from '../../core/dates.ts';
import type { Session } from '../../terminal/session.ts';
import { MAX_TABS } from '../../terminal/sessions.ts';
import { useMachine, useStore } from '../machine.ts';
import css from './StatusBar.module.css';

/** Tabs on the left, the cat and the clock on the right. */
export function StatusBar() {
  const { system, sessions } = useMachine();
  const { open, active } = useStore(sessions.state);
  const { mood } = useStore(system.macan.body);

  return (
    <div className={css.bar}>
      <div className={css.tabs} role="tablist" aria-label="Terminal tabs">
        {open.map((session, index) => (
          <Tab
            key={session.id}
            session={session}
            index={index}
            selected={session === active}
            closable={open.length > 1}
          />
        ))}
      </div>
      {open.length < MAX_TABS && (
        <button
          type="button"
          className={css.add}
          aria-label="New tab"
          title="New tab (Alt+T)"
          onClick={() => sessions.open()}
        >
          +
        </button>
      )}
      <span className={css.space} />
      <button
        type="button"
        className={css.mood}
        title="How is he doing?"
        onClick={() => sessions.active?.editor.fill('macan')}
      >
        <span className={css.label}>macan: </span>
        {mood}
      </button>
      <Clock />
    </div>
  );
}

function Tab({
  session,
  index,
  selected,
  closable,
}: {
  session: Session;
  index: number;
  selected: boolean;
  closable: boolean;
}) {
  const { sessions } = useMachine();
  const { title } = useStore(session.state);
  return (
    <span className={css.tab} data-selected={selected}>
      <button
        type="button"
        role="tab"
        aria-selected={selected}
        title={`${title} (Alt+${index + 1})`}
        onClick={() => sessions.activate(session)}
        onAuxClick={(event) => event.button === 1 && sessions.close(session)}
      >
        {index + 1}:<span>{title}</span>
      </button>
      {closable && selected && (
        <button
          type="button"
          className={css.close}
          aria-label={`Close tab ${index + 1}`}
          title="Close (Alt+W)"
          onClick={() => sessions.close(session)}
        >
          x
        </button>
      )}
    </span>
  );
}

function Clock() {
  const { system } = useMachine();
  const [now, setNow] = useState(() => system.now());
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      setNow(system.now());
      timer = setTimeout(tick, 60_000 - (Date.now() % 60_000) + 50);
    };
    tick();
    return () => clearTimeout(timer);
  }, [system]);
  return <time className={css.clock}>{formatDate(now, '%R')}</time>;
}
