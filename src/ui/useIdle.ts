import { useEffect } from 'react';
import { useMachine } from './machine.ts';

const BORED_AFTER = 120;
const ASLEEP_AFTER = 200;
const ACTIVITY = ['keydown', 'pointerdown', 'pointermove', 'wheel'] as const;

/** Notices when nobody is there any more. First he says something, then he falls asleep. */
export function useIdle(): void {
  const { system, sessions } = useMachine();
  useEffect(() => {
    const { macan, events, power } = system;
    let last = performance.now();
    let told = false;
    let minutes = 0;
    const active = () => {
      last = performance.now();
      told = false;
    };
    const check = () => {
      if (document.hidden || power.get() !== 'on') return;
      const now = performance.now();
      const seconds = (now - last) / 1000;
      // So that he knows tomorrow when you left.
      if (Math.floor(now / 60_000) !== minutes) {
        minutes = Math.floor(now / 60_000);
        macan.stay();
      }
      // Watching a game or the rain is not doing nothing.
      if (sessions.active?.state.get().mode !== 'prompt') return;
      if (seconds > BORED_AFTER && !told) {
        told = true;
        events.emit('idle', { seconds });
      }
      if (seconds > ASLEEP_AFTER && !macan.body.get().asleep) macan.sleep();
    };
    const timer = setInterval(check, 5000);
    for (const type of ACTIVITY) window.addEventListener(type, active, { passive: true });
    return () => {
      clearInterval(timer);
      for (const type of ACTIVITY) window.removeEventListener(type, active);
    };
  }, [system, sessions]);
}
