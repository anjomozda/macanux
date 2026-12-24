import { useEffect } from 'react';
import type { Session } from '../../terminal/session.ts';
import { useMachine } from '../machine.ts';

const INTERRUPTED = 130;

/** Small things Macan does because of you, and that are not worth a comment. */
export function useManners(session: Session | undefined): void {
  const { system } = useMachine();
  useEffect(() => {
    if (!session) return;
    const { macan, events } = system;
    const { editor, state } = session;

    // He types along when somebody is fast.
    let strokes: number[] = [];
    let length = editor.text.length;
    const typing = editor.state.subscribe(() => {
      const grown = editor.text.length - length;
      length = editor.text.length;
      if (grown !== 1) return;
      const now = performance.now();
      strokes = [...strokes.filter((time) => now - time < 1600), now];
      if (strokes.length >= 8) macan.strike('typing', 1.4);
    });

    // He watches things that take long.
    let timer: ReturnType<typeof setInterval> | undefined;
    const working = state.subscribe(() => {
      clearInterval(timer);
      const { mode, app } = state.get();
      if (mode === 'running' && !app) timer = setInterval(() => macan.strike('loading', 1.4), 1200);
    });

    const failed = events.on('line', ({ status }) => {
      if (status === 0 || status === INTERRUPTED || macan.body.get().pose) return;
      macan.strike('error', 2.5);
    });

    return () => {
      clearInterval(timer);
      for (const off of [typing, working, failed]) off();
    };
  }, [system, session]);
}
