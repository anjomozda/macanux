import { useEffect } from 'react';
import { useMachine, useStore, useTouch } from '../machine.ts';
import { KeyRow } from './KeyRow.tsx';
import { tabAction } from './keys.ts';
import { MacanView } from './MacanView.tsx';
import { SessionView } from './SessionView.tsx';
import { StatusBar } from './StatusBar.tsx';
import { useManners } from './useManners.ts';
import css from './TerminalView.module.css';

/** The terminal with its tabs. */
export function TerminalView() {
  const { sessions } = useMachine();
  const { open, active } = useStore(sessions.state);
  const touch = useTouch();
  useTabKeys();
  useManners(active);
  if (!active) return null;

  return (
    <div className={css.terminal}>
      <div className={css.stage}>
        {/* Tabs in the background keep their place: a game, a text, a half-typed line. */}
        {open.map((session) => (
          <SessionView key={session.id} session={session} active={session === active} />
        ))}
        <MacanView session={active} />
      </div>
      <StatusBar />
      {touch && <KeyRow session={active} />}
    </div>
  );
}

/** Alt+T, Alt+W and Alt+1 to 9 work everywhere, also inside of apps. */
function useTabKeys(): void {
  const { sessions } = useMachine();
  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      const action = tabAction(event, sessions);
      if (!action) return;
      event.preventDefault();
      event.stopPropagation();
      action();
    };
    window.addEventListener('keydown', press, { capture: true });
    return () => window.removeEventListener('keydown', press, { capture: true });
  }, [sessions]);
}
