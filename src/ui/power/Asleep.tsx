import { useEffect, useState } from 'react';
import { formatDate } from '../../core/dates.ts';
import { ANIMATIONS } from '../../mascot/sprites.ts';
import { useMachine } from '../machine.ts';
import { Sprite } from '../Sprite.tsx';
import { useAnyKey } from './useAnyKey.ts';
import css from './Rest.module.css';

/** Sleep mode: the terminal behind it is only a faint glow. */
export function Asleep() {
  const { system } = useMachine();
  const [now, setNow] = useState(() => system.now());
  useAnyKey(() => system.wake(), 300);
  useEffect(() => {
    const timer = setInterval(() => setNow(system.now()), 1000);
    return () => clearInterval(timer);
  }, [system]);
  return (
    <div className={css.asleep} role="status">
      <Sprite animation={ANIMATIONS.sleeping} scale={6} />
      <p className={css.clock}>{formatDate(now, '%R')}</p>
      <p className={css.hint}>Shh. Any key wakes us both.</p>
    </div>
  );
}
