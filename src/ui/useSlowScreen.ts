import { useEffect, useState } from 'react';
import { useMachine, useMaybeStore, useStore } from './machine.ts';

/** Milliseconds. With longer frames than this, a game looks like a slide show. */
const TOO_LONG = 40;
const FRAMES = 15;
/** How long to wait before every measurement. Opening something says nothing about the machine. */
const PAUSES = [700, 1500, 3000];

/**
 * True once this machine has turned out to be too slow for the effects of the tube, for example
 * because it has no graphics card. Measured a few times whenever something else is shown.
 */
export function useSlowScreen(): boolean {
  const { system, sessions } = useMachine();
  const power = useStore(system.power);
  const { active } = useStore(sessions.state);
  const app = useMaybeStore(active?.state)?.app?.id;
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    if (slow || power !== 'on') return;
    let timer: ReturnType<typeof setTimeout>;
    let frame = 0;
    const measure = (round: number) => {
      const times: number[] = [];
      let last = 0;
      const next = (now: number) => {
        if (last > 0) times.push(now - last);
        last = now;
        if (times.length < FRAMES) frame = requestAnimationFrame(next);
        // The median, because one long frame can have many reasons.
        else if (times.sort((a, b) => a - b)[FRAMES >> 1]! > TOO_LONG) setSlow(true);
        else wait(round + 1);
      };
      frame = requestAnimationFrame(next);
    };
    const wait = (round: number) => {
      const pause = PAUSES[round];
      if (pause !== undefined) timer = setTimeout(() => measure(round), pause);
    };
    wait(0);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
    };
  }, [slow, power, app]);

  return slow;
}
